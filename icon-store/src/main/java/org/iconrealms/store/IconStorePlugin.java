package org.iconrealms.store;

import com.google.gson.JsonArray;
import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import org.bukkit.Bukkit;
import org.bukkit.ChatColor;
import org.bukkit.command.Command;
import org.bukkit.command.CommandSender;
import org.bukkit.entity.Player;
import org.bukkit.event.EventHandler;
import org.bukkit.event.Listener;
import org.bukkit.event.player.PlayerJoinEvent;
import org.bukkit.plugin.java.JavaPlugin;
import org.bukkit.scheduler.BukkitTask;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicLong;
import java.util.logging.Level;

public final class IconStorePlugin extends JavaPlugin implements Listener {
  private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build();
  private final AtomicBoolean polling = new AtomicBoolean(false);
  private final AtomicLong lastSuccess = new AtomicLong(0);
  private final AtomicLong delivered = new AtomicLong(0);
  private volatile String lastError = "";
  private BukkitTask pollTask;

  @Override
  public void onEnable() {
    saveDefaultConfig();
    getServer().getPluginManager().registerEvents(this, this);
    schedulePolling();
  }

  @Override
  public void onDisable() {
    if (pollTask != null) pollTask.cancel();
  }

  private void schedulePolling() {
    if (pollTask != null) pollTask.cancel();
    if (!configured()) {
      getLogger().warning("IconStore is not configured. Set website-url, shared-secret and server-id in config.yml, then /iconstore reload.");
      return;
    }
    long seconds = Math.max(10, getConfig().getLong("poll-seconds", 30));
    pollTask = Bukkit.getScheduler().runTaskTimer(this, this::poll, 100L, seconds * 20L);
    getLogger().info("Delivering store purchases for server '" + serverId() + "' every " + seconds + "s.");
  }

  private boolean configured() {
    String secret = getConfig().getString("shared-secret", "");
    return !websiteUrl().isBlank() && !secret.isBlank() && !"change-me".equals(secret) && !serverId().isBlank();
  }

  private String websiteUrl() {
    String url = getConfig().getString("website-url", "").trim();
    while (url.endsWith("/")) url = url.substring(0, url.length() - 1);
    return url;
  }

  private String serverId() {
    return getConfig().getString("server-id", "").trim().toLowerCase();
  }

  /** Runs on the main thread: snapshot online players, then fetch the queue asynchronously. */
  private void poll() {
    if (!configured() || !polling.compareAndSet(false, true)) return;
    JsonArray online = new JsonArray();
    for (Player player : Bukkit.getOnlinePlayers()) {
      JsonObject p = new JsonObject();
      p.addProperty("username", player.getName());
      p.addProperty("uuid", player.getUniqueId().toString());
      online.add(p);
    }
    JsonObject body = new JsonObject();
    body.addProperty("server", serverId());
    body.add("online", online);

    Bukkit.getScheduler().runTaskAsynchronously(this, () -> {
      try {
        JsonObject response = post("/api/plugin/store/queue", body);
        JsonArray commands = response.has("commands") ? response.getAsJsonArray("commands") : new JsonArray();
        lastSuccess.set(System.currentTimeMillis());
        lastError = "";
        if (commands.size() == 0) {
          polling.set(false);
          return;
        }
        Bukkit.getScheduler().runTask(this, () -> runCommands(commands));
      } catch (Exception error) {
        lastError = error.getMessage() == null ? error.getClass().getSimpleName() : error.getMessage();
        getLogger().log(Level.WARNING, "Could not reach the IconRealms store: " + lastError);
        polling.set(false);
      }
    });
  }

  /** Main thread. Executes commands one by one with a small delay, then acknowledges them. */
  private void runCommands(JsonArray commands) {
    List<JsonObject> queue = new ArrayList<>();
    for (JsonElement element : commands) queue.add(element.getAsJsonObject());
    long gap = Math.max(0, getConfig().getLong("ticks-between-commands", 2));
    List<String> done = new ArrayList<>();
    Set<String> notify = new HashSet<>();

    Runnable[] step = new Runnable[1];
    int[] index = {0};
    step[0] = () -> {
      if (index[0] >= queue.size()) {
        finish(done, notify);
        return;
      }
      JsonObject cmd = queue.get(index[0]++);
      String id = str(cmd, "id");
      String command = str(cmd, "command");
      String username = str(cmd, "username");
      boolean requireOnline = !cmd.has("requireOnline") || cmd.get("requireOnline").getAsBoolean();
      Player player = findPlayer(username, str(cmd, "uuid"));
      if (requireOnline && player == null) {
        // Player left between the poll and now: leave it pending, it will be offered again.
        Bukkit.getScheduler().runTaskLater(this, step[0], 0L);
        return;
      }
      try {
        if (getConfig().getBoolean("log-commands", true)) getLogger().info("[" + username + "] " + command);
        Bukkit.dispatchCommand(Bukkit.getConsoleSender(), command);
        done.add(id);
        if (player != null) notify.add(player.getName());
      } catch (Exception error) {
        // Still acknowledge: re-running a half-applied command is worse than staff re-sending it.
        getLogger().log(Level.SEVERE, "Store command failed: " + command, error);
        done.add(id);
      }
      Bukkit.getScheduler().runTaskLater(this, step[0], gap);
    };
    step[0].run();
  }

  private void finish(List<String> done, Set<String> notify) {
    delivered.addAndGet(done.size());
    String message = getConfig().getString("delivered-message", "");
    if (message != null && !message.isBlank()) {
      for (String name : notify) {
        Player player = Bukkit.getPlayerExact(name);
        if (player != null) player.sendMessage(ChatColor.translateAlternateColorCodes('&', message));
      }
    }
    if (done.isEmpty()) {
      polling.set(false);
      return;
    }
    JsonObject ack = new JsonObject();
    ack.addProperty("server", serverId());
    JsonArray ids = new JsonArray();
    done.forEach(ids::add);
    ack.add("ids", ids);
    Bukkit.getScheduler().runTaskAsynchronously(this, () -> {
      for (int attempt = 1; attempt <= 3; attempt++) {
        try {
          post("/api/plugin/store/ack", ack);
          break;
        } catch (Exception error) {
          getLogger().warning("Could not confirm delivered commands (attempt " + attempt + "): " + error.getMessage());
          try { Thread.sleep(2000L * attempt); } catch (InterruptedException ignored) { Thread.currentThread().interrupt(); }
        }
      }
      polling.set(false);
    });
  }

  private Player findPlayer(String username, String uuid) {
    if (uuid != null && !uuid.isBlank()) {
      try {
        Player byUuid = Bukkit.getPlayer(UUID.fromString(uuid));
        if (byUuid != null) return byUuid;
      } catch (IllegalArgumentException ignored) {
        // not a UUID
      }
    }
    return username == null || username.isBlank() ? null : Bukkit.getPlayerExact(username);
  }

  private JsonObject post(String path, JsonObject body) throws Exception {
    HttpRequest request = HttpRequest.newBuilder(URI.create(websiteUrl() + path))
        .timeout(Duration.ofSeconds(15))
        .header("content-type", "application/json")
        .header("user-agent", "IconStore/" + getDescription().getVersion())
        .header("x-icon-register-secret", getConfig().getString("shared-secret", ""))
        .POST(HttpRequest.BodyPublishers.ofString(body.toString(), StandardCharsets.UTF_8))
        .build();
    HttpResponse<String> response = http.send(request, HttpResponse.BodyHandlers.ofString());
    if (response.statusCode() == 401) throw new IllegalStateException("shared-secret rejected by website (401)");
    if (response.statusCode() >= 300) throw new IllegalStateException("website returned HTTP " + response.statusCode());
    JsonElement parsed = JsonParser.parseString(response.body());
    return parsed.isJsonObject() ? parsed.getAsJsonObject() : new JsonObject();
  }

  private static String str(JsonObject obj, String key) {
    return obj.has(key) && !obj.get(key).isJsonNull() ? obj.get(key).getAsString() : "";
  }

  @EventHandler
  public void onJoin(PlayerJoinEvent event) {
    long delay = Math.max(1, getConfig().getLong("join-check-delay-seconds", 4)) * 20L;
    Bukkit.getScheduler().runTaskLater(this, this::poll, delay);
  }

  @Override
  public boolean onCommand(CommandSender sender, Command command, String label, String[] args) {
    String sub = args.length == 0 ? "status" : args[0].toLowerCase();
    switch (sub) {
      case "reload" -> {
        reloadConfig();
        schedulePolling();
        sender.sendMessage(ChatColor.GREEN + "IconStore reloaded. Server id: " + serverId());
      }
      case "check", "force" -> {
        poll();
        sender.sendMessage(ChatColor.GREEN + "Checking the store for pending purchases…");
      }
      default -> {
        long last = lastSuccess.get();
        sender.sendMessage(ChatColor.LIGHT_PURPLE + "IconStore " + ChatColor.GRAY + "server-id: " + ChatColor.WHITE + serverId());
        sender.sendMessage(ChatColor.GRAY + "Configured: " + (configured() ? ChatColor.GREEN + "yes" : ChatColor.RED + "no"));
        sender.sendMessage(ChatColor.GRAY + "Last contact: " + ChatColor.WHITE + (last == 0 ? "never" : ((System.currentTimeMillis() - last) / 1000) + "s ago"));
        sender.sendMessage(ChatColor.GRAY + "Commands delivered since start: " + ChatColor.WHITE + delivered.get());
        if (!lastError.isBlank()) sender.sendMessage(ChatColor.RED + "Last error: " + lastError);
        sender.sendMessage(ChatColor.GRAY + "Usage: /iconstore <status|check|reload>");
      }
    }
    return true;
  }
}
