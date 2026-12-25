#include <WiFi.h>
#include <HTTPClient.h>
#include <esp_system.h>

// Settings. Keep real passwords and keys out of GitHub.
const char* WIFI_NAME = "your-wifi";
const char* WIFI_PASS = "your-password";
const char* BACKUP_NAME = "your-hotspot";
const char* BACKUP_PASS = "your-hotspot-password";
const char* SERVER_URL = "http://192.168.1.10:5000/api/heartbeats";
const char* DEVICE_KEY = "key-from-the-dashboard";

bool useBackup = false;

void connectWifi() {
  WiFi.disconnect();
  WiFi.begin(useBackup ? BACKUP_NAME : WIFI_NAME, useBackup ? BACKUP_PASS : WIFI_PASS);
  for (int i = 0; i < 20 && WiFi.status() != WL_CONNECTED; i++) delay(500);
}

// Return your sensor's reading here. NAN means no sensor is connected.
float readSensor() {
  return NAN;
}

// Restart your sensor library here, for example by calling its begin() again.
void resetSensor() {
  Serial.println("Sensor reset requested");
}

void setup() {
  Serial.begin(115200);
  WiFi.mode(WIFI_STA);
  connectWifi();
}

void loop() {
  if (WiFi.status() != WL_CONNECTED) connectWifi();

  String body = "{\"wifiSignal\":" + String(WiFi.RSSI()) +
                ",\"freeMemory\":" + String(ESP.getFreeHeap()) +
                ",\"uptime\":" + String(millis() / 1000) +
                ",\"restartReason\":\"" + String((int)esp_reset_reason()) + "\"";
  float sensor = readSensor();
  if (!isnan(sensor)) body += ",\"sensorValue\":" + String(sensor);
  body += "}";

  HTTPClient http;
  http.begin(SERVER_URL);
  http.addHeader("Content-Type", "application/json");
  http.addHeader("x-device-key", DEVICE_KEY);
  int status = http.POST(body);
  String reply = status == 201 ? http.getString() : "";
  http.end();
  Serial.println(status);

  if (reply.indexOf("switch_hotspot") >= 0) {
    useBackup = true;
    connectWifi();
  }
  if (reply.indexOf("reset_sensor") >= 0) resetSensor();

  delay(10000);
}