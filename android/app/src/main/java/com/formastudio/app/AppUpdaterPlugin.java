package com.formastudio.app;

import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.Settings;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.BufferedInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.util.Locale;

@CapacitorPlugin(name = "ApkUpdater")
public class AppUpdaterPlugin extends Plugin {

    private static boolean isTrustedGitHubHost(String host) {
        if (host == null) return false;
        String lower = host.toLowerCase(Locale.US);
        return lower.equals("github.com")
            || lower.equals("api.github.com")
            || lower.equals("objects.githubusercontent.com")
            || lower.equals("release-assets.githubusercontent.com")
            || lower.endsWith(".githubusercontent.com");
    }

    private static String bytesToHex(byte[] bytes) {
        StringBuilder sb = new StringBuilder(bytes.length * 2);
        for (byte b : bytes) {
            sb.append(String.format("%02x", b & 0xff));
        }
        return sb.toString();
    }

    private String getPackageSigningSha256(PackageInfo pkgInfo) {
        if (pkgInfo == null) return "";
        try {
            Signature[] sigs = null;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P && pkgInfo.signingInfo != null) {
                sigs = pkgInfo.signingInfo.hasMultipleSigners()
                    ? pkgInfo.signingInfo.getApkContentsSigners()
                    : pkgInfo.signingInfo.getSigningCertificateHistory();
            } else {
                sigs = pkgInfo.signatures;
            }
            if (sigs == null || sigs.length == 0) return "";
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            return bytesToHex(md.digest(sigs[0].toByteArray()));
        } catch (Exception e) {
            return "";
        }
    }

    @SuppressWarnings("deprecation")
    private PackageInfo getInstalledPackageInfo() throws PackageManager.NameNotFoundException {
        PackageManager pm = getContext().getPackageManager();
        String pkgName = getContext().getPackageName();
        int flags = Build.VERSION.SDK_INT >= Build.VERSION_CODES.P
            ? PackageManager.GET_SIGNING_CERTIFICATES
            : PackageManager.GET_SIGNATURES;
        return pm.getPackageInfo(pkgName, flags);
    }

    @SuppressWarnings("deprecation")
    private PackageInfo getArchivePackageInfo(String apkPath) {
        PackageManager pm = getContext().getPackageManager();
        int flags = Build.VERSION.SDK_INT >= Build.VERSION_CODES.P
            ? PackageManager.GET_SIGNING_CERTIFICATES
            : PackageManager.GET_SIGNATURES;
        return pm.getPackageArchiveInfo(apkPath, flags);
    }

    private File getSafeUpdatesDir() {
        File base = getContext().getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
        if (base == null) {
            base = getContext().getFilesDir();
        }
        File dir = new File(base, "updates");
        if (!dir.exists()) {
            dir.mkdirs();
        }
        return dir;
    }

    @PluginMethod
    public void getInstalledInfo(PluginCall call) {
        try {
            PackageInfo info = getInstalledPackageInfo();
            long code = Build.VERSION.SDK_INT >= Build.VERSION_CODES.P
                ? info.getLongVersionCode()
                : info.versionCode;
            JSObject ret = new JSObject();
            ret.put("packageName", info.packageName);
            ret.put("versionName", info.versionName != null ? info.versionName : "1.0.0");
            ret.put("versionCode", code);
            ret.put("signingSha256", getPackageSigningSha256(info));
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Unable to read installed package info: " + e.getMessage());
        }
    }

    @PluginMethod
    public void canRequestPackageInstalls(PluginCall call) {
        boolean granted = true;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            granted = getContext().getPackageManager().canRequestPackageInstalls();
        }
        JSObject ret = new JSObject();
        ret.put("granted", granted);
        call.resolve(ret);
    }

    @PluginMethod
    public void openUnknownSourcesSettings(PluginCall call) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            Intent intent = new Intent(
                Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                Uri.parse("package:" + getContext().getPackageName())
            );
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
        }
        JSObject ret = new JSObject();
        ret.put("opened", true);
        call.resolve(ret);
    }

    @PluginMethod
    public void downloadAndVerifyApk(PluginCall call) {
        String rawUrl = call.getString("url");
        String expectedSha256 = call.getString("expectedSha256");
        String rawName = call.getString("fileName", "forma-update.apk");

        if (rawUrl == null || expectedSha256 == null || expectedSha256.length() != 64) {
            call.reject("Missing update URL or expected SHA-256 checksum.");
            return;
        }

        getBridge().execute(() -> {
            File targetFile = null;
            try {
                URL currentUrl = new URL(rawUrl);
                if (!"https".equalsIgnoreCase(currentUrl.getProtocol()) || !isTrustedGitHubHost(currentUrl.getHost())) {
                    call.reject("Blocked download URL outside official HTTPS GitHub release hosts.");
                    return;
                }

                // Safely follow up to 4 HTTPS GitHub CDN redirects
                HttpURLConnection conn = null;
                for (int i = 0; i < 4; i++) {
                    conn = (HttpURLConnection) currentUrl.openConnection();
                    conn.setInstanceFollowRedirects(false);
                    conn.setConnectTimeout(15000);
                    conn.setReadTimeout(30000);
                    int code = conn.getResponseCode();
                    if (code >= 300 && code < 400) {
                        String loc = conn.getHeaderField("Location");
                        conn.disconnect();
                        if (loc == null) {
                            call.reject("Redirect missing Location header.");
                            return;
                        }
                        URL nextUrl = new URL(currentUrl, loc);
                        if (!"https".equalsIgnoreCase(nextUrl.getProtocol()) || !isTrustedGitHubHost(nextUrl.getHost())) {
                            call.reject("Blocked unsafe redirect host: " + nextUrl.getHost());
                            return;
                        }
                        currentUrl = nextUrl;
                    } else {
                        break;
                    }
                }

                if (conn == null || conn.getResponseCode() != HttpURLConnection.HTTP_OK) {
                    call.reject("Failed to download APK from GitHub Releases.");
                    return;
                }

                String safeName = rawName.replaceAll("[^a-zA-Z0-9._-]", "_");
                if (!safeName.toLowerCase(Locale.US).endsWith(".apk")) {
                    safeName += ".apk";
                }
                File updatesDir = getSafeUpdatesDir();
                targetFile = new File(updatesDir, safeName);
                String canonicalDir = updatesDir.getCanonicalPath() + File.separator;
                if (!targetFile.getCanonicalPath().startsWith(canonicalDir)) {
                    call.reject("Unsafe update storage path rejected.");
                    return;
                }

                MessageDigest digest = MessageDigest.getInstance("SHA-256");
                try (InputStream in = new BufferedInputStream(conn.getInputStream());
                     FileOutputStream out = new FileOutputStream(targetFile)) {
                    byte[] buf = new byte[8192];
                    int read;
                    while ((read = in.read(buf)) != -1) {
                        digest.update(buf, 0, read);
                        out.write(buf, 0, read);
                    }
                    out.flush();
                } finally {
                    conn.disconnect();
                }

                String actualSha256 = bytesToHex(digest.digest());
                if (!actualSha256.equalsIgnoreCase(expectedSha256.trim())) {
                    if (targetFile.exists()) targetFile.delete();
                    call.reject("SHA-256 checksum mismatch. Downloaded APK discarded to protect installation.");
                    return;
                }

                PackageInfo installed = getInstalledPackageInfo();
                PackageInfo archive = getArchivePackageInfo(targetFile.getAbsolutePath());
                if (archive == null) {
                    if (targetFile.exists()) targetFile.delete();
                    call.reject("Downloaded file is not a valid Android APK package.");
                    return;
                }

                boolean pkgMatch = installed.packageName.equals(archive.packageName);
                String installedSig = getPackageSigningSha256(installed);
                String archiveSig = getPackageSigningSha256(archive);
                boolean sigMatch = !installedSig.isEmpty() && installedSig.equalsIgnoreCase(archiveSig);

                if (!pkgMatch || !sigMatch) {
                    if (targetFile.exists()) targetFile.delete();
                    call.reject("APK package ID or signing certificate mismatch.");
                    return;
                }

                JSObject ret = new JSObject();
                ret.put("localPath", targetFile.getAbsolutePath());
                ret.put("sha256", actualSha256);
                ret.put("packageIdMatch", true);
                ret.put("signatureMatch", true);
                call.resolve(ret);
            } catch (Exception e) {
                if (targetFile != null && targetFile.exists()) {
                    targetFile.delete();
                }
                call.reject("APK verification failed: " + e.getMessage());
            }
        });
    }

    @PluginMethod
    public void installDownloadedApk(PluginCall call) {
        String localPath = call.getString("localPath");
        if (localPath == null || localPath.trim().isEmpty()) {
            call.reject("Missing downloaded APK path.");
            return;
        }
        try {
            File updatesDir = getSafeUpdatesDir();
            File apkFile = new File(localPath);
            String canonicalDir = updatesDir.getCanonicalPath() + File.separator;
            if (!apkFile.getCanonicalPath().startsWith(canonicalDir) || !apkFile.exists()) {
                call.reject("APK update file does not exist inside verified updates folder.");
                return;
            }

            Uri contentUri = FileProvider.getUriForFile(
                getContext(),
                getContext().getPackageName() + ".fileprovider",
                apkFile
            );
            Intent intent = new Intent(Intent.ACTION_VIEW);
            intent.setDataAndType(contentUri, "application/vnd.android.package-archive");
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);

            JSObject ret = new JSObject();
            ret.put("launched", true);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Failed to open Android Package Installer: " + e.getMessage());
        }
    }
}
