package com.aprovan.lahilo;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import android.view.Window;
import androidx.activity.result.ActivityResult;
import androidx.core.content.FileProvider;
import androidx.core.util.AtomicFile;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/** Native speech, file export, durable storage, and system bar styling. */
@CapacitorPlugin(name = "Lahilo")
public class LahiloPlugin extends Plugin {

    private static final String[] LOCALES = { "es-ES", "en-US", "fr-FR" };

    private final Handler main = new Handler(Looper.getMainLooper());
    private final List<Runnable> waiting = new ArrayList<>();
    private TextToSpeech tts;
    private boolean ttsReady;
    private boolean ttsOk;
    private PluginCall speaking;
    private String speakingId;
    private int utterance;

    @Override
    public void load() {
        tts = new TextToSpeech(getContext(), (status) ->
            main.post(() -> {
                ttsOk = status == TextToSpeech.SUCCESS;
                if (ttsOk) tts.setOnUtteranceProgressListener(progress);
                markReady();
            })
        );
        // Some engines never answer; don't hold up startup.
        main.postDelayed(this::markReady, 4000);
    }

    private void markReady() {
        ttsReady = true;
        List<Runnable> run = new ArrayList<>(waiting);
        waiting.clear();
        for (Runnable r : run) r.run();
    }

    private void whenReady(Runnable r) {
        main.post(() -> {
            if (ttsReady) r.run();
            else waiting.add(r);
        });
    }

    // Speech

    private final UtteranceProgressListener progress = new UtteranceProgressListener() {
        @Override
        public void onStart(String id) {}

        @Override
        public void onDone(String id) {
            main.post(() -> finish(id, true));
        }

        @Override
        public void onStop(String id, boolean interrupted) {
            main.post(() -> finish(id, false));
        }

        @Override
        public void onError(String id) {
            main.post(() -> finish(id, false));
        }
    };

    private void finish(String id, boolean done) {
        if (speaking == null || !id.equals(speakingId)) return;
        PluginCall call = speaking;
        speaking = null;
        speakingId = null;
        JSObject res = new JSObject();
        res.put("done", done);
        call.resolve(res);
    }

    private void cancelSpeech() {
        if (speaking != null) finish(speakingId, false);
        if (ttsOk) tts.stop();
    }

    /** Prefer an installed voice that works offline, in the requested region. */
    private Voice voiceFor(Locale locale) {
        Set<Voice> voices;
        try {
            voices = tts.getVoices();
        } catch (RuntimeException e) {
            return null;
        }
        if (voices == null) return null;
        Voice best = null;
        int bestScore = Integer.MIN_VALUE;
        for (Voice v : voices) {
            if (!v.getLocale().getLanguage().equals(locale.getLanguage())) continue;
            Set<String> f = v.getFeatures();
            if (f != null && f.contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED)) continue;
            int score = (v.isNetworkConnectionRequired() ? 0 : 10000) + (v.getLocale().getCountry().equals(locale.getCountry()) ? 1000 : 0) + v.getQuality();
            if (score > bestScore) {
                best = v;
                bestScore = score;
            }
        }
        return best;
    }

    private boolean supports(Locale locale) {
        return ttsOk && (voiceFor(locale) != null || tts.isLanguageAvailable(locale) >= TextToSpeech.LANG_AVAILABLE);
    }

    @PluginMethod
    public void voices(PluginCall call) {
        whenReady(() -> {
            JSArray langs = new JSArray();
            for (String tag : LOCALES) {
                Locale l = Locale.forLanguageTag(tag);
                if (supports(l)) langs.put(l.getLanguage());
            }
            JSObject res = new JSObject();
            res.put("languages", langs);
            call.resolve(res);
        });
    }

    @PluginMethod
    public void speak(PluginCall call) {
        String text = call.getString("text", "");
        Locale locale = Locale.forLanguageTag(call.getString("locale", "en-US"));
        float rate = call.getFloat("rate", 1f);
        whenReady(() -> {
            cancelSpeech();
            speaking = call;
            speakingId = "u" + (++utterance);
            if (!supports(locale)) {
                finish(speakingId, false);
                return;
            }
            Voice v = voiceFor(locale);
            if (v == null || tts.setVoice(v) != TextToSpeech.SUCCESS) tts.setLanguage(locale);
            tts.setSpeechRate(rate);
            int max = TextToSpeech.getMaxSpeechInputLength();
            String clipped = text.length() > max ? text.substring(0, max) : text;
            if (tts.speak(clipped, TextToSpeech.QUEUE_FLUSH, null, speakingId) != TextToSpeech.SUCCESS) finish(speakingId, false);
        });
    }

    @PluginMethod
    public void stopSpeaking(PluginCall call) {
        main.post(() -> {
            cancelSpeech();
            call.resolve();
        });
    }

    @Override
    protected void handleOnPause() {
        cancelSpeech();
    }

    @Override
    protected void handleOnDestroy() {
        main.removeCallbacksAndMessages(null);
        if (tts != null) tts.shutdown();
    }

    // Export

    private File exportDir() {
        return new File(getContext().getCacheDir(), "exports");
    }

    @PluginMethod
    public void exportFile(PluginCall call) {
        String name = call.getString("name", "lahilo.json").replace('/', '-');
        String type = call.getString("type", "application/json");
        byte[] data = call.getString("data", "").getBytes(StandardCharsets.UTF_8);
        File dir = exportDir();
        File file = new File(dir, name);
        try {
            File[] old = dir.listFiles();
            if (old != null) for (File f : old) f.delete();
            dir.mkdirs();
            try (FileOutputStream out = new FileOutputStream(file)) {
                out.write(data);
            }
        } catch (IOException e) {
            call.reject("Could not write the file", e);
            return;
        }
        // Keep large payloads out of the saved activity state.
        call.getData().remove("data");
        if (call.getBoolean("share", false)) {
            Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", file);
            Intent send = new Intent(Intent.ACTION_SEND).setType(type).putExtra(Intent.EXTRA_STREAM, uri).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            getActivity().startActivity(Intent.createChooser(send, name));
            saved(call, true);
            return;
        }
        Intent save = new Intent(Intent.ACTION_CREATE_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE)
            .setType(type)
            .putExtra(Intent.EXTRA_TITLE, name);
        startActivityForResult(call, save, "onExportTarget");
    }

    @ActivityCallback
    private void onExportTarget(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Intent target = result.getData();
        if (result.getResultCode() != Activity.RESULT_OK || target == null || target.getData() == null) {
            saved(call, false);
            return;
        }
        File file = new File(exportDir(), call.getString("name", "lahilo.json").replace('/', '-'));
        try (OutputStream out = getContext().getContentResolver().openOutputStream(target.getData(), "wt")) {
            if (out == null) throw new IOException("No output stream");
            out.write(new AtomicFile(file).readFully());
            saved(call, true);
        } catch (IOException | RuntimeException e) {
            call.reject("Could not save the file", e);
        }
    }

    private void saved(PluginCall call, boolean ok) {
        JSObject res = new JSObject();
        res.put("saved", ok);
        call.resolve(res);
    }

    // Storage

    private AtomicFile stateFile() {
        return new AtomicFile(new File(getContext().getFilesDir(), "lahilo-state.json"));
    }

    @PluginMethod
    public void loadState(PluginCall call) {
        JSObject res = new JSObject();
        try {
            res.put("value", new String(stateFile().readFully(), StandardCharsets.UTF_8));
        } catch (IOException ignored) {}
        call.resolve(res);
    }

    @PluginMethod
    public void saveState(PluginCall call) {
        String value = call.getString("value");
        AtomicFile file = stateFile();
        if (value == null) {
            file.delete();
            call.resolve();
            return;
        }
        FileOutputStream out = null;
        try {
            out = file.startWrite();
            out.write(value.getBytes(StandardCharsets.UTF_8));
            file.finishWrite(out);
            call.resolve();
        } catch (IOException e) {
            if (out != null) file.failWrite(out);
            call.reject("Could not save", e);
        }
    }

    // Theme

    @PluginMethod
    public void setTheme(PluginCall call) {
        boolean dark = call.getBoolean("dark", false);
        main.post(() -> {
            int bg = Color.parseColor(dark ? "#16151b" : "#fbfaf6");
            Window window = getActivity().getWindow();
            window.getDecorView().setBackgroundColor(bg);
            getBridge().getWebView().setBackgroundColor(bg);
            WindowInsetsControllerCompat bars = WindowCompat.getInsetsController(window, window.getDecorView());
            bars.setAppearanceLightStatusBars(!dark);
            bars.setAppearanceLightNavigationBars(!dark);
            call.resolve();
        });
    }
}
