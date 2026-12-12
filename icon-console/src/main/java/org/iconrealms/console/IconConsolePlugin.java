package org.iconrealms.console;

import com.google.gson.JsonArray;
import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import org.bukkit.Bukkit;
import org.bukkit.ChatColor;
import org.bukkit.command.Command;
import org.bukkit.command.CommandSender;
import org.bukkit.plugin.java.JavaPlugin;
import org.bukkit.scheduler.BukkitTask;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.RandomAccessFile;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.ConcurrentLinkedQueue;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicLong;

public final class IconConsolePlugin extends JavaPlugin {
  private static final int MAX_READ_BYTES = 256 * 1024;
  private static final int START_TAIL_BYTES = 24 * 1024;

  private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(8)).build();
  private final AtomicBoolean syncing = new AtomicBoolean(false);
  private final AtomicLong lastSuccess = new AtomicLong(0);
  private final AtomicLong commandsRun = new AtomicLong(0);
  private final ConcurrentLinkedQueue<JsonObject> results = new ConcurrentLinkedQueue<>();
  private final List<String> carryLines = new ArrayList<>();

  private BukkitTask task;
  private volatile boolean watching = false;
  private volatile long nextSyncAt = 0;
  private volatile long lastWarnAt = 0;
  private volatile String lastError = "";
  private volatile boolean sendReset = true;
  private long filePos = -1;

  @Override
  public void onEnable() {
    saveDefaultConfig();
    start();
  }

  @Override
  public void onDisable() {
    if (task != null) task.cancel();
  }

  private void start() {
    if (task != null) task.cancel();
    filePos = -1;
    sendReset = true;
    nextSyncAt = 0;
    synchronized (carryLines) { carryLines.clear(); }
    if (!configured()) {
      getLogger().warning("IconConsole is not configured. Set website-url, shared-secret and server-id in config.yml, then /iconconsole reload.");
      return;
    }
    // Checks every half second whether a sync is due; the sync itself runs off the main thread.
    task = Bukkit.getScheduler().runTaskTimerAsynchronously(this, this::maybeSync, 40L, 10L);
    getLogger().info("Streaming console to " + websiteUrl() + " as '" + serverId() + "'.");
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
    return getConfig().getString("server-id", "").trim().toLowerCase(Locale.ROOT);
  }

  private void maybeSync() {
    long now = System.currentTimeMillis();
    if (now < nextSyncAt || !syncing.compareAndSet(false, true)) return;
    try {
      sync();
      lastSuccess.set(System.currentTimeMillis());
      lastError = "";
      long fast = Math.max(500, getConfig().getLong("fast-sync-ms", 1000));
      long idle = Math.max(1, getConfig().getLong("idle-sync-seconds", 5)) * 1000L;
      nextSyncAt = System.currentTimeMillis() + (watching ? fast : idle);
    } catch (Exception error) {
      lastError = error.getMessage() == null ? error.getClass().getSimpleName() : error.getMessage();
      if (now - lastWarnAt > 60_000) {
        lastWarnAt = now;
        getLogger().warning("Could not reach the IconRealms website: " + lastError);
      }
      nextSyncAt = System.currentTimeMillis() + 10_000;
    } finally {
      syncing.set(false);
    }
  }

  private void sync() throws Exception {
    List<String> lines;
    synchronized (carryLines) {
      carryLines.addAll(readNewLines());
      lines = new ArrayList<>(carryLines.subList(Math.max(0, carryLines.size() - 1000), carryLines.size()));
    }
    JsonObject body = new JsonObject();
    body.addProperty("server", serverId());
    body.addProperty("serverName", getConfig().getString("server-name", serverId()));
    body.addProperty("version", getDescription().getVersion());
    if (sendReset) body.addProperty("reset", true);
    JsonArray lineArray = new JsonArray();
    lines.forEach(lineArray::add);
    body.add("lines", lineArray);
    JsonArray resultArray = new JsonArray();
    List<JsonObject> sentResults = new ArrayList<>();
    for (JsonObject result; (result = results.poll()) != null; ) {
      resultArray.add(result);
      sentResults.add(result);
    }
    body.add("results", resultArray);

    JsonObject response;
    try {
      response = post("/api/plugin/console/sync", body);
    } catch (Exception error) {
      results.addAll(sentResults); // retry next time; lines stay in carryLines
      synchronized (carryLines) {
        if (carryLines.size() > 2000) carryLines.subList(0, carryLines.size() - 2000).clear();
      }
      throw error;
    }
    synchronized (carryLines) { carryLines.clear(); } // only sync() adds lines, and syncs never overlap
    sendReset = false;
    watching = response.has("watching") && response.get("watching").getAsBoolean();
    if (response.has("commands") && response.get("commands").isJsonArray()) {
      JsonArray commands = response.getAsJsonArray("commands");
      if (commands.size() > 0) Bukkit.getScheduler().runTask(this, () -> runCommands(commands));
    }
  }

  /** Main thread. */
  private void runCommands(JsonArray commands) {
    boolean allowed = getConfig().getBoolean("allow-commands", true);
    List<String> blocked = new ArrayList<>();
    for (String value : getConfig().getStringList("blocked-commands")) blocked.add(value.toLowerCase(Locale.ROOT).replaceFirst("^/", ""));
    for (JsonElement element : commands) {
      JsonObject cmd = element.getAsJsonObject();
      String command = str(cmd, "command").trim();
      if (command.startsWith("/")) command = command.substring(1);
      String by = str(cmd, "by");
      JsonObject result = new JsonObject();
      result.addProperty("id", str(cmd, "id"));
      result.addProperty("command", command);
      if (command.isEmpty()) continue;
      String label = command.split(" ", 2)[0].toLowerCase(Locale.ROOT);
      if (label.contains(":")) label = label.substring(label.indexOf(':') + 1);
      if (!allowed || blocked.contains(label)) {
        getLogger().warning("Blocked website command from " + by + ": " + command);
        result.addProperty("ok", false);
        result.addProperty("error", (allowed ? "'" + label + "' is blocked on this server" : "website commands are disabled on this server") + ": " + command);
        results.add(result);
        continue;
      }
      getLogger().info("[web] " + by + " issued server command: /" + command);
      try {
        boolean found = Bukkit.dispatchCommand(Bukkit.getConsoleSender(), command);
        result.addProperty("ok", found);
        if (!found) result.addProperty("error", "Unknown command: " + command);
        commandsRun.incrementAndGet();
      } catch (Exception error) {
        result.addProperty("ok", false);
        result.addProperty("error", command + " -> " + error.getClass().getSimpleName() + ": " + error.getMessage());
      }
      results.add(result);
    }
    nextSyncAt = 0; // send the output right away
  }

  /** Reads complete lines appended to the log file since the last call. */
  private List<String> readNewLines() {
    List<String> out = new ArrayList<>();
    File file = new File(getConfig().getString("log-file", "logs/latest.log"));
    if (!file.isAbsolute()) file = new File(new File(".").getAbsoluteFile(), file.getPath());
    if (!file.isFile()) return out;
    try (RandomAccessFile raf = new RandomAccessFile(file, "r")) {
      long length = raf.length();
      boolean skipPartial = false;
      if (filePos < 0) {
        filePos = Math.max(0, length - START_TAIL_BYTES);
        skipPartial = filePos > 0;
      } else if (length < filePos) {
        filePos = 0; // log rotated
      }
      if (length == filePos) return out;
      int toRead = (int) Math.min(MAX_READ_BYTES, length - filePos);
      byte[] buf = new byte[toRead];
      raf.seek(filePos);
      raf.readFully(buf);
      int lastNewline = -1;
      for (int i = buf.length - 1; i >= 0; i--) if (buf[i] == '\n') { lastNewline = i; break; }
      if (lastNewline < 0) {
        if (toRead == MAX_READ_BYTES) filePos += toRead; // absurdly long line: drop it
        return out;
      }
      filePos += lastNewline + 1;
      String chunk = new String(buf, 0, lastNewline, StandardCharsets.UTF_8);
      String[] split = chunk.split("\r?\n", -1);
      for (int i = skipPartial ? 1 : 0; i < split.length; i++) out.add(split[i]);
    } catch (Exception error) {
      lastError = "log read failed: " + error.getMessage();
    }
    return out;
  }

  private JsonObject post(String path, JsonObject body) throws Exception {
    HttpRequest request = HttpRequest.newBuilder(URI.create(websiteUrl() + path))
        .timeout(Duration.ofSeconds(15))
        .header("content-type", "application/json")
        .header("user-agent", "IconConsole/" + getDescription().getVersion())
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

  @Override
  public boolean onCommand(CommandSender sender, Command command, String label, String[] args) {
    String sub = args.length == 0 ? "status" : args[0].toLowerCase(Locale.ROOT);
    if (sub.equals("reload")) {
      reloadConfig();
      start();
      sender.sendMessage(ChatColor.GREEN + "IconConsole reloaded. Server id: " + serverId());
      return true;
    }
    long last = lastSuccess.get();
    sender.sendMessage(ChatColor.LIGHT_PURPLE + "IconConsole " + ChatColor.GRAY + "server-id: " + ChatColor.WHITE + serverId());
    sender.sendMessage(ChatColor.GRAY + "Configured: " + (configured() ? ChatColor.GREEN + "yes" : ChatColor.RED + "no"));
    sender.sendMessage(ChatColor.GRAY + "Last contact: " + ChatColor.WHITE + (last == 0 ? "never" : ((System.currentTimeMillis() - last) / 1000) + "s ago") + (watching ? ChatColor.GREEN + " (admin watching)" : ""));
    sender.sendMessage(ChatColor.GRAY + "Website commands: " + (getConfig().getBoolean("allow-commands", true) ? ChatColor.GREEN + "allowed" : ChatColor.RED + "disabled") + ChatColor.GRAY + " · run since start: " + ChatColor.WHITE + commandsRun.get());
    if (!lastError.isBlank()) sender.sendMessage(ChatColor.RED + "Last error: " + lastError);
    sender.sendMessage(ChatColor.GRAY + "Usage: /iconconsole <status|reload>");
    return true;
  }
}
