package org.iconrealms.stats;

import com.google.gson.Gson;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Properties;
import java.util.UUID;
import org.bukkit.ChatColor;
import org.bukkit.OfflinePlayer;
import org.bukkit.Statistic;
import org.bukkit.World;
import org.bukkit.command.Command;
import org.bukkit.command.CommandExecutor;
import org.bukkit.command.CommandSender;
import org.bukkit.configuration.ConfigurationSection;
import org.bukkit.entity.Player;
import org.bukkit.event.EventHandler;
import org.bukkit.event.EventPriority;
import org.bukkit.event.Listener;
import org.bukkit.event.player.PlayerJoinEvent;
import org.bukkit.event.player.PlayerQuitEvent;
import org.bukkit.plugin.java.JavaPlugin;
import org.jetbrains.annotations.NotNull;

/**
 * Sends this sub server's live metrics and every online player's stats to the IconRealms website
 * (POST /api/plugin/stats). Players who leave between sends are included once as offlinePlayers so
 * their final stats are saved.
 */
public final class IconStatsPlugin extends JavaPlugin implements CommandExecutor, Listener {
  private static final DateTimeFormatter DATE = DateTimeFormatter.ofPattern("d MMM yyyy", Locale.ENGLISH);

  private final Gson gson = new Gson();
  private final Map<UUID, Map<String, Object>> leftSinceLastSend = new LinkedHashMap<>();
  private HttpClient client;
  private int task = -1;
  private long startedAtMillis;
  private String lastCrashAt = "";
  private volatile long lastApiPingMs;
  private volatile String lastSendResult = "not sent yet";
  private volatile long lastSendAtMillis;
  private int uniquePlayers;
  private int joinsToday;
  private LocalDate joinsDay = LocalDate.now();

  @Override
  public void onEnable() {
    startedAtMillis = System.currentTimeMillis();
    saveDefaultConfig();
    loadRuntimeState();
    writeRuntimeState(false);
    buildClient();
    uniquePlayers = getServer().getOfflinePlayers().length;
    getServer().getPluginManager().registerEvents(this, this);
    if (getCommand("iconstats") != null) getCommand("iconstats").setExecutor(this);
    if (getCommand("stats") != null) getCommand("stats").setExecutor(this);
    restartTask();
    if (!configured()) {
      getLogger().warning("Set website-url and shared-secret in plugins/IconStats/config.yml, then run /iconstats reload.");
    }
  }

  @Override
  public void onDisable() {
    if (task != -1) getServer().getScheduler().cancelTask(task);
    writeRuntimeState(true);
    if (!configured()) return;
    // Final send: nobody is online any more, and everyone's last stats are saved.
    for (Player player : getServer().getOnlinePlayers()) leftSinceLastSend.put(player.getUniqueId(), playerEntry(player));
    Map<String, Object> payload = payload(List.of());
    send(payload);
  }

  // ---------------------------------------------------------------- events

  @EventHandler(priority = EventPriority.MONITOR)
  public void onJoin(PlayerJoinEvent event) {
    if (!event.getPlayer().hasPlayedBefore()) uniquePlayers++;
    LocalDate today = LocalDate.now();
    if (!today.equals(joinsDay)) {
      joinsDay = today;
      joinsToday = 0;
    }
    joinsToday++;
    leftSinceLastSend.remove(event.getPlayer().getUniqueId());
  }

  @EventHandler(priority = EventPriority.MONITOR)
  public void onQuit(PlayerQuitEvent event) {
    leftSinceLastSend.put(event.getPlayer().getUniqueId(), playerEntry(event.getPlayer()));
  }

  // ---------------------------------------------------------------- commands

  @Override
  public boolean onCommand(@NotNull CommandSender sender, @NotNull Command command, @NotNull String label, @NotNull String[] args) {
    if ("stats".equalsIgnoreCase(command.getName())) return statsCommand(sender, args);
    if (!sender.hasPermission("iconstats.admin")) {
      sender.sendMessage(ChatColor.RED + "You do not have permission to use this command.");
      return true;
    }
    String sub = args.length == 0 ? "status" : args[0].toLowerCase(Locale.ROOT);
    switch (sub) {
      case "reload" -> {
        reloadConfig();
        buildClient();
        restartTask();
        sender.sendMessage(ChatColor.GREEN + "IconStats config reloaded.");
      }
      case "push" -> {
        if (!configured()) {
          sender.sendMessage(ChatColor.RED + "Not configured: set website-url and shared-secret first.");
          return true;
        }
        Map<String, Object> payload = currentPayload();
        getServer().getScheduler().runTaskAsynchronously(this, () -> {
          send(payload);
          getServer().getScheduler().runTask(this, () -> sender.sendMessage(ChatColor.GRAY + "Stats sent: " + ChatColor.WHITE + lastSendResult));
        });
      }
      case "status" -> {
        sender.sendMessage(ChatColor.GOLD + "IconStats " + getDescription().getVersion());
        sender.sendMessage(ChatColor.GRAY + "Website: " + ChatColor.WHITE + websiteUrl());
        sender.sendMessage(ChatColor.GRAY + "Configured: " + (configured() ? ChatColor.GREEN + "yes" : ChatColor.RED + "no (set shared-secret)"));
        sender.sendMessage(ChatColor.GRAY + "Server: " + ChatColor.WHITE + getConfig().getString("server-name", "")
            + ChatColor.GRAY + " (id " + serverId() + ")");
        sender.sendMessage(ChatColor.GRAY + "Last send: " + ChatColor.WHITE + lastSendResult
            + (lastSendAtMillis > 0 ? ChatColor.GRAY + " " + ((System.currentTimeMillis() - lastSendAtMillis) / 1000) + "s ago" : "")
            + ChatColor.GRAY + ", API ping " + ChatColor.WHITE + lastApiPingMs + "ms");
        sender.sendMessage(ChatColor.GRAY + "PlaceholderAPI: " + ChatColor.WHITE + (papi() ? "found" : "not installed"));
      }
      default -> sender.sendMessage(ChatColor.YELLOW + "Usage: /iconstats <status|push|reload>");
    }
    return true;
  }

  private boolean statsCommand(CommandSender sender, String[] args) {
    Player target;
    if (args.length > 0) {
      target = getServer().getPlayerExact(args[0]);
      if (target == null) {
        sender.sendMessage(message("player-not-found", Map.of()));
        return true;
      }
    } else if (sender instanceof Player player) {
      target = player;
    } else {
      sender.sendMessage(ChatColor.YELLOW + "Usage: /stats <player>");
      return true;
    }
    Map<String, String> stats = statsFor(target);
    sender.sendMessage(message("stats-header", Map.of("player", target.getName(), "server", getConfig().getString("server-name", ""))));
    if (stats.isEmpty()) {
      sender.sendMessage(message("stats-none", Map.of()));
      return true;
    }
    for (Map.Entry<String, String> entry : stats.entrySet()) {
      sender.sendMessage(message("stats-line", Map.of("label", labelFor(entry.getKey()), "value", entry.getValue())));
    }
    return true;
  }

  // ---------------------------------------------------------------- sending

  private void restartTask() {
    if (task != -1) getServer().getScheduler().cancelTask(task);
    long period = Math.max(10, getConfig().getInt("interval-seconds", 30)) * 20L;
    // Snapshot on the main thread (Bukkit/PlaceholderAPI aren't thread safe), send off it.
    task = getServer().getScheduler().scheduleSyncRepeatingTask(this, () -> {
      if (!configured()) {
        getServer().getScheduler().runTaskAsynchronously(this, () -> writeRuntimeState(false));
        return;
      }
      Map<String, Object> payload = currentPayload();
      getServer().getScheduler().runTaskAsynchronously(this, () -> {
        writeRuntimeState(false);
        send(payload);
      });
    }, 40L, period);
  }

  private Map<String, Object> currentPayload() {
    List<Map<String, Object>> online = new ArrayList<>();
    for (Player player : getServer().getOnlinePlayers()) online.add(playerEntry(player));
    return payload(online);
  }

  private Map<String, Object> payload(List<Map<String, Object>> online) {
    List<Map<String, Object>> left = new ArrayList<>(leftSinceLastSend.values());
    leftSinceLastSend.clear();

    int pingTotal = 0;
    for (Map<String, Object> player : online) pingTotal += Math.max(0, (Integer) player.getOrDefault("pingMs", 0));

    Map<String, Object> metrics = new LinkedHashMap<>();
    double[] tps = tps();
    metrics.put("tps", tps[0]);
    metrics.put("tps5m", tps[1]);
    metrics.put("tps15m", tps[2]);
    double mspt = mspt();
    if (mspt >= 0) metrics.put("mspt", mspt);
    Runtime runtime = Runtime.getRuntime();
    metrics.put("memoryUsedMb", (runtime.totalMemory() - runtime.freeMemory()) / 1048576L);
    metrics.put("memoryMaxMb", runtime.maxMemory() / 1048576L);
    metrics.put("cpuCores", runtime.availableProcessors());
    int chunks = 0;
    int entities = 0;
    for (World world : getServer().getWorlds()) {
      chunks += world.getLoadedChunks().length;
      entities += world.getEntities().size();
    }
    metrics.put("loadedChunks", chunks);
    metrics.put("entities", entities);
    metrics.put("worlds", getServer().getWorlds().size());
    metrics.put("uniquePlayers", uniquePlayers);
    metrics.put("joinsToday", LocalDate.now().equals(joinsDay) ? joinsToday : 0);
    metrics.put("version", getServer().getName() + " " + getServer().getBukkitVersion());
    metrics.put("apiPingMs", lastApiPingMs);
    metrics.put("averagePlayerPingMs", online.isEmpty() ? 0 : Math.round((double) pingTotal / online.size()));
    metrics.put("uptimeMs", System.currentTimeMillis() - startedAtMillis);
    metrics.put("maxPlayers", getServer().getMaxPlayers());
    metrics.put("lastRestartAt", Instant.ofEpochMilli(startedAtMillis).toString());
    metrics.put("lastCrashAt", lastCrashAt);

    Map<String, Object> payload = new LinkedHashMap<>();
    payload.put("serverId", serverId());
    payload.put("serverName", getConfig().getString("server-name", serverId()));
    payload.put("serverIp", getConfig().getString("server-ip", ""));
    payload.put("gamemodeId", serverId());
    payload.put("gamemodeName", getConfig().getString("server-name", serverId()));
    payload.put("role", "gamemode");
    payload.put("players", online);
    payload.put("offlinePlayers", left);
    payload.put("metrics", metrics);
    return payload;
  }

  private void send(Map<String, Object> payload) {
    HttpRequest request = HttpRequest.newBuilder()
        .uri(URI.create(websiteUrl() + "/api/plugin/stats"))
        .timeout(Duration.ofSeconds(getConfig().getInt("request-timeout-seconds", 10)))
        .header("Content-Type", "application/json")
        .header("x-icon-register-secret", getConfig().getString("shared-secret", ""))
        .POST(HttpRequest.BodyPublishers.ofString(gson.toJson(payload)))
        .build();
    try {
      long started = System.nanoTime();
      HttpResponse<String> response = client.send(request, HttpResponse.BodyHandlers.ofString());
      lastApiPingMs = Math.max(1L, Duration.ofNanos(System.nanoTime() - started).toMillis());
      lastSendAtMillis = System.currentTimeMillis();
      if (response.statusCode() >= 200 && response.statusCode() < 300) {
        lastSendResult = "OK";
      } else {
        lastSendResult = "HTTP " + response.statusCode() + (response.statusCode() == 401 ? " (wrong shared-secret)" : "");
        getLogger().warning("Website rejected stats: " + lastSendResult);
      }
    } catch (IOException exception) {
      lastSendResult = "failed: " + exception.getClass().getSimpleName();
      getLogger().fine("Stats send failed: " + exception.getMessage());
    } catch (InterruptedException exception) {
      Thread.currentThread().interrupt();
    }
  }

  // ---------------------------------------------------------------- player stats

  private Map<String, Object> playerEntry(Player player) {
    Map<String, Object> item = new LinkedHashMap<>();
    item.put("username", player.getName());
    item.put("uuid", player.getUniqueId().toString());
    item.put("rank", rankFor(player));
    item.put("pingMs", player.getPing());
    item.put("stats", statsFor(player));
    return item;
  }

  private Map<String, String> statsFor(Player player) {
    Map<String, String> stats = new LinkedHashMap<>();
    ConfigurationSection placeholders = getConfig().getConfigurationSection("placeholders");
    if (placeholders != null && papi()) {
      for (String key : placeholders.getKeys(false)) {
        String placeholder = wrap(placeholders.getString(key, ""));
        if (placeholder.isEmpty()) continue;
        String value = placeholder(player, placeholder);
        if (!value.isBlank() && !value.equals(placeholder)) stats.put(key, ChatColor.stripColor(value));
      }
    }
    int kills = player.getStatistic(Statistic.PLAYER_KILLS);
    int deaths = player.getStatistic(Statistic.DEATHS);
    if (builtin("kills")) stats.put("kills", Integer.toString(kills));
    if (builtin("deaths")) stats.put("deaths", Integer.toString(deaths));
    if (builtin("kdr")) stats.put("kdr", String.format(Locale.ROOT, "%.2f", deaths == 0 ? (double) kills : (double) kills / deaths));
    if (builtin("mobKills")) stats.put("mobKills", Integer.toString(player.getStatistic(Statistic.MOB_KILLS)));
    if (builtin("playtime")) stats.put("playtime", duration(player.getStatistic(Statistic.PLAY_ONE_MINUTE) / 20L));
    if (builtin("firstJoined") && player.getFirstPlayed() > 0) {
      stats.put("firstJoined", DATE.format(Instant.ofEpochMilli(player.getFirstPlayed()).atZone(ZoneId.systemDefault())));
    }
    return stats;
  }

  private boolean builtin(String key) {
    return getConfig().getBoolean("builtin-stats." + key, true);
  }

  private String rankFor(Player player) {
    String placeholder = wrap(getConfig().getString("rank-placeholder", ""));
    if (!placeholder.isEmpty() && papi()) {
      String value = ChatColor.stripColor(placeholder(player, placeholder));
      if (!value.isBlank() && !value.equals(placeholder) && !"default".equalsIgnoreCase(value)) return displayRank(value);
    }
    ConfigurationSection ranks = getConfig().getConfigurationSection("rank-permissions");
    if (ranks != null) {
      for (String rank : ranks.getKeys(false)) {
        String permission = ranks.getString(rank, "");
        if (!permission.isBlank() && player.hasPermission(permission)) return rank;
      }
    }
    return "Member";
  }

  /** Maps a group name like "sradmin" to the configured rank name like "Sr Admin". */
  private String displayRank(String raw) {
    String key = raw.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9+]", "");
    ConfigurationSection ranks = getConfig().getConfigurationSection("rank-permissions");
    if (ranks != null) {
      for (String rank : ranks.getKeys(false)) {
        String rankKey = rank.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9+]", "");
        String group = ranks.getString(rank, "").toLowerCase(Locale.ROOT).replaceFirst("^group\\.", "");
        if (key.equals(rankKey) || key.equals(group)) return rank;
      }
    }
    return raw.trim();
  }

  private boolean papi() {
    return getServer().getPluginManager().isPluginEnabled("PlaceholderAPI");
  }

  private String placeholder(Player player, String placeholder) {
    try {
      String value = me.clip.placeholderapi.PlaceholderAPI.setPlaceholders((OfflinePlayer) player, placeholder);
      return value == null ? "" : value.trim();
    } catch (LinkageError | RuntimeException exception) {
      return "";
    }
  }

  private static String wrap(String placeholder) {
    String clean = placeholder == null ? "" : placeholder.trim();
    if (clean.isEmpty()) return "";
    return clean.startsWith("%") && clean.endsWith("%") ? clean : "%" + clean + "%";
  }

  private static String duration(long seconds) {
    long days = seconds / 86400;
    long hours = (seconds % 86400) / 3600;
    long minutes = (seconds % 3600) / 60;
    if (days > 0) return days + "d " + hours + "h " + minutes + "m";
    if (hours > 0) return hours + "h " + minutes + "m";
    return minutes + "m";
  }

  private static String labelFor(String key) {
    return switch (key) {
      case "kdr" -> "K/D";
      case "mobKills" -> "Mob Kills";
      case "genSlots" -> "Gen Slots";
      case "firstJoined" -> "First Joined";
      case "ac", "fc", "mc" -> key.toUpperCase(Locale.ROOT);
      default -> {
        String spaced = key.replaceAll("([a-z])([A-Z])", "$1 $2").replace('_', ' ');
        yield spaced.isEmpty() ? key : Character.toUpperCase(spaced.charAt(0)) + spaced.substring(1);
      }
    };
  }

  // ---------------------------------------------------------------- server metrics

  private double[] tps() {
    try {
      Object value = getServer().getClass().getMethod("getTPS").invoke(getServer());
      if (value instanceof double[] values && values.length >= 3) {
        return new double[] {round(Math.min(20, values[0])), round(Math.min(20, values[1])), round(Math.min(20, values[2]))};
      }
    } catch (ReflectiveOperationException | RuntimeException ignored) {
      // Not Paper: no TPS API.
    }
    return new double[] {-1, -1, -1};
  }

  private double mspt() {
    try {
      Object value = getServer().getClass().getMethod("getAverageTickTime").invoke(getServer());
      if (value instanceof Number number) return round(number.doubleValue());
    } catch (ReflectiveOperationException | RuntimeException ignored) {
      // Not Paper.
    }
    return -1;
  }

  private static double round(double value) {
    return Math.round(value * 100.0) / 100.0;
  }

  // ---------------------------------------------------------------- config + state

  private boolean configured() {
    String secret = getConfig().getString("shared-secret", "");
    return !websiteUrl().isBlank() && secret != null && !secret.isBlank() && !"change-me".equals(secret);
  }

  private String websiteUrl() {
    String url = getConfig().getString("website-url", "");
    if (url == null) return "";
    return url.endsWith("/") ? url.substring(0, url.length() - 1) : url;
  }

  private String serverId() {
    String id = getConfig().getString("server-id", "");
    if (id == null || id.isBlank()) id = getConfig().getString("server-name", "server");
    return id.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]+", "-").replaceAll("(^-+|-+$)", "");
  }

  private void buildClient() {
    client = HttpClient.newBuilder()
        .connectTimeout(Duration.ofSeconds(getConfig().getInt("request-timeout-seconds", 10)))
        .build();
  }

  private String message(String key, Map<String, String> values) {
    String text = getConfig().getString("messages." + key, "");
    for (Map.Entry<String, String> entry : values.entrySet()) text = text.replace("{" + entry.getKey() + "}", entry.getValue());
    return ChatColor.translateAlternateColorCodes('&', text);
  }

  /** If the last run never reached onDisable, the server crashed (or was killed) at some point after it started. */
  private void loadRuntimeState() {
    File file = new File(getDataFolder(), "runtime-state.properties");
    if (!file.exists()) return;
    Properties properties = new Properties();
    try (FileInputStream input = new FileInputStream(file)) {
      properties.load(input);
      lastCrashAt = properties.getProperty("last-crash-at", "");
      if (!Boolean.parseBoolean(properties.getProperty("clean-stop", "true"))) {
        lastCrashAt = properties.getProperty("last-seen-at", properties.getProperty("started-at", Instant.now().toString()));
      }
    } catch (IOException exception) {
      getLogger().fine("Could not read runtime state: " + exception.getMessage());
    }
  }

  private synchronized void writeRuntimeState(boolean cleanStop) {
    getDataFolder().mkdirs();
    Properties properties = new Properties();
    properties.setProperty("clean-stop", Boolean.toString(cleanStop));
    properties.setProperty("started-at", Instant.ofEpochMilli(startedAtMillis).toString());
    properties.setProperty("last-seen-at", Instant.now().toString());
    properties.setProperty("last-crash-at", lastCrashAt);
    try (FileOutputStream output = new FileOutputStream(new File(getDataFolder(), "runtime-state.properties"))) {
      properties.store(output, "IconStats runtime state");
    } catch (IOException exception) {
      getLogger().fine("Could not write runtime state: " + exception.getMessage());
    }
  }
}
