/*
 * PNGTubeProjector/source/control/script.js
 *
 * Script for Controller Source of Application
 * 
 * Copyright (c) 2026 SmbdyRttn All rights reserved.
 * BSD-1-Clause
 */
const imgs        = {};
const $           = (id) => document.getElementById(id);
let   mouth       = "idle",
      speaking    = false,
      manualBlink = false,
      autoBlink   = false,
      action      = false,
      last        = 0,
      nextBlink   = performance.now() + 3000,
      blinkUntil  = 0,
      actionUntil = 0;
const sequence    = ["talk_c", "talk_b", "talk_a", "talk_b", "talk_c", "idle"];
let   step        = 0;

// Select the visible sprite from mouth, blink and action state; update the preview only when needed.
function draw()
{
    if (!imgs.idle) return;
    const m = imgs[mouth] ? mouth : "talk_a";
    const k =
        action && imgs.action
            ? "action"
            : manualBlink || autoBlink
                ? m === "idle"
                    ? "blink"
                    : m + "_blink"
                : m;
    if ($("sprite").dataset.state !== k) {
        $("sprite").src = imgs[k].src;
        $("sprite").dataset.state = k;
        $("state").textContent = k + ".png";
    }
    $("speech").setAttribute("aria-pressed", speaking);
    $("blink").setAttribute("aria-pressed", manualBlink || autoBlink);
    document
        .querySelectorAll("[data-mouth]")
        .forEach((b) => b.setAttribute("aria-pressed", b.dataset.mouth === m));
}

// Select a mouth frame and update the preview.
function choose(m)
{
    stopMic();
    mouth    = imgs[m] ? m : "talk_a";
    speaking = false;
    action   = false;
    draw();
}

document.querySelectorAll("[data-mouth]").forEach((b) => (b.onclick = () => choose(b.dataset.mouth)));

$("speech").onclick = () => {
    stopMic();
    speaking = !speaking;
    action   = false;

    if (!speaking) mouth = "idle";
    draw();
};

$("blink").onclick = () => {
    manualBlink = !manualBlink;
    draw();
};

$("action").onclick = () => startAction(performance.now());

$("reset").onclick = () => {
    stopMic();
    mouth = "idle";
    speaking = manualBlink = autoBlink = action = false;
    scheduleBlink(performance.now());
    draw();
};

$("bg").onchange    = (e) => ($("stage").style.background = e.target.value);
$("custom").oninput = (e) => ($("stage").style.background = e.target.value);

// Drive animation timing, automatic blinking, speech and idle actions.
function tick(t)
{
    sampleMic(t);
    if (action && t >= actionUntil) {
        action = false;
        scheduleAction(t);
    }
    updateAutoAction(t);
    if (speaking && !action && t - last >= +$("speed").value) {
        mouth = sequence[step++ % sequence.length];
        last  = t;
    }
    if (!$("auto").checked) {
        autoBlink = false;
        nextBlink = Infinity;
    } else if (autoBlink) {
        if (t >= blinkUntil) {
            autoBlink = false;
            scheduleBlink(t);
        }
    } else if (t >= nextBlink) {
        autoBlink  = true;
        blinkUntil = t + actionNumber("blinkDuration", 150);
    } else if (!Number.isFinite(nextBlink)) 
        scheduleBlink(t);

    draw();
    requestAnimationFrame(tick);
}

document.addEventListener("keydown", (e) => {
    if (
        e.repeat  ||
        e.ctrlKey ||
        e.altKey  ||
        e.metaKey ||
        ["INPUT", "SELECT", "TEXTAREA"].includes(e.target.tagName)
    )
        return;

    const k = e.key.toLowerCase();

    if ("1234".includes(k) && k.length === 1) 
        choose(["idle", "talk_c", "talk_b", "talk_a"][+k - 1]);
    else if (k === "m") $("mic").click();
    else if (k === "s") $("speech").click();
    else if (k === "b") $("blink").click();
    else if (k === "a") $("action").click();
    else if (k === "r") $("reset").click();
});

// Direct microphone capture and audio analysis.
let   micStream  = null,
      ctx        = null,
      analyser   = null,
      samples    = null,
      micActive  = false,
      pending    = false,
      generation = 0,
      envelope   = 0,
      lastSample = 0,
      micState   = 0;
const thresholds = ["tc", "tb", "ta"];

// Keep microphone thresholds ordered and update their displayed values.
function updateThresholds(changed)
{
    let v = thresholds.map((k) => +$(k).value);
    let i = thresholds.indexOf(changed);
    if (i >= 0) {
        for (let j = i - 1; j >= 0; j--) 
            v[j] = Math.min(v[j], v[j + 1] - 1);

        for (let j = i + 1; j < 3; j++) 
            v[j] = Math.max(v[j], v[j - 1] + 1);
    }
    thresholds.forEach((k, j) => {
        $(k).value             = v[j];
        $(k + "v").textContent = v[j] + " dBFS";
    });
    $("relv").textContent = $("rel").value + " ms";
}
thresholds.forEach((k) => ($(k).oninput = () => updateThresholds(k)));
$("rel").oninput = () => updateThresholds();
updateThresholds();

// Release active audio resources and reset the audio state.
function stopMic()
{
    stopObsAudio();
    generation++;
    pending   = false;
    micActive = false;
    
    if (micStream) 
        micStream.getTracks().forEach((t) => t.stop());
    
    if (ctx) 
        ctx.close().catch(() => {});
    
    micStream      = ctx          = analyser     = samples = null;
    envelope       = fastEnvelope = slowEnvelope = 0;
    cadenceLevel   = micState     = 0;
    cadenceChanged = lastSample   = 0;

    $("mic").textContent       = "Enable microphone";
    $("mic").setAttribute("aria-pressed", "false");
    $("micstatus").textContent = "Microphone off";
    $("level").value           = -80;
    $("db").textContent        = "−80 dBFS";
}


$("mic").onclick = async () => {
    if ($("audioBackend").value === "obs") {
        if (obsWanted) {
            stopMic();
            mouth = "idle";
            draw();
        } else {
            stopMic();
            startObsAudio();
        }
        return;
    }
    if (micActive || pending) {
        stopMic();
        mouth = "idle";
        draw();
        return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
        $("micstatus").textContent =
            "Microphone unavailable. Open in a supported browser or serve on localhost.";
        return;
    }
    const token = ++generation;
    pending     = true;

    $("mic").textContent       = "Cancel microphone";
    $("micstatus").textContent = "Requesting permission…";

    let stream, audio;
    try {
        stream = await navigator.mediaDevices.getUserMedia({
            audio: {
                ...($("device").value ? { deviceId: { exact: $("device").value } } : {}),
                echoCancellation: false,
                noiseSuppression: false,
                autoGainControl:  false,
            },
        });
        
        if (token !== generation) {
            stream.getTracks().forEach((t) => t.stop());
            return;
        }
        audio = new (window.AudioContext || window.webkitAudioContext)();
        await audio.resume();
        
        if (token !== generation) {
            stream.getTracks().forEach((t) => t.stop());
            await audio.close();
            return;
        }
        const a   = audio.createAnalyser();
        a.fftSize = 1024;
        
        audio.createMediaStreamSource(stream).connect(a);
        
        micStream = stream;
        ctx       = audio;
        analyser  = a;
        samples   = new Float32Array(a.fftSize);
        pending   = false;
        micActive = true;
        speaking  = false;
        mouth     = "idle";

        $("mic").textContent = "Disable microphone";
        $("mic").setAttribute("aria-pressed", "true");
        $("micstatus").textContent = "Listening locally";
        
        refreshDevices();

        stream.getAudioTracks().forEach((t) =>
            t.addEventListener("ended", () => {
                if (token === generation) {
                    stopMic();
                    mouth = "idle";
                    draw();
                }
            })
        );

        draw();
    } catch (e) {
        if (stream) stream.getTracks().forEach((t) => t.stop());
        if (audio && audio.state !== "closed") audio.close().catch(() => {});
        if (token === generation) {
            stopMic();
            mouth = "idle";
    
            speaking = false;
            draw();
            $("micstatus").textContent = "Microphone error: " + e.message;
        }
    }
};
let fastEnvelope   = 0,
    slowEnvelope   = 0,
    cadenceLevel   = 0,
    cadenceChanged = 0;

// Estimate audio envelope and cadence, then choose a mouth frame.
function sampleMic(t)
{
    if (!micActive && !obsWanted) return;

    let rms;

    if (obsWanted) {
        rms = obsReady && t - obsMeterTime < 200 ? obsRms : 0;
    } else {
        analyser.getFloatTimeDomainData(samples);
        let sum = 0;
        for (const x of samples) sum += x * x;
        rms = Math.sqrt(sum / samples.length);
    }

    const dt   = lastSample ? Math.min(250, t - lastSample) : 16;
    lastSample = t;
    const tau  = rms > envelope ? 25 : +$("rel").value;
    envelope  += (rms - envelope) * (1 - Math.exp(-dt / tau));
    const db   = Math.max(-80, 20 * Math.log10(Math.max(envelope, 0.0001)));

    $("level").value = db;
    $("db").textContent = db.toFixed(1) + " dBFS";
    
    const levels = thresholds.map((k) => +$(k).value);

    while (micState < 3 && db >= levels[micState])        micState++;
    while (micState > 0 && db < levels[micState - 1] - 3) micState--;

    fastEnvelope += (rms - fastEnvelope) * (1 - Math.exp(-dt / 22));
    slowEnvelope += (rms - slowEnvelope) * (1 - Math.exp(-dt / 160));
    
    const fastDb   = 20 * Math.log10(Math.max(fastEnvelope, 0.0001)),
          contrast = 20 * Math.log10(Math.max(fastEnvelope, 0.0001) / Math.max(slowEnvelope, 0.0001));
    let   target   = micState;

    if ($("cadenceMode").value === "cadence") {
        const sensitivity = +$("cadenceSense").value,
              delta       = 5.5 - sensitivity * 0.4;

        if (fastDb < levels[0] - 3) 
            target = 0;
        else if (contrast > delta)  
            target = Math.min(3, Math.max(1, micState + 1));
        else if (contrast < -delta) 
            target = Math.max(0, micState - 1);

        if (target === 0 || t - cadenceChanged >= 55) {
            if (target !== cadenceLevel) {
                cadenceLevel   = target;
                cadenceChanged = t;
            }
        }
        target = cadenceLevel;
    } else cadenceLevel = target;

    mouth = ["idle", "talk_c", "talk_b", "talk_a"][target];
}
window.addEventListener("pagehide", stopMic);

// Controller preferences and default values.
const settingsKey = "eppl.orange.streaming.v1";
const settingIds  = [
    "audioBackend",
    "obsPort",
    "obsRemember",
    "speed",
    "tc",
    "tb",
    "ta",
    "rel",
    "auto",
    "blinkMin",
    "blinkMax",
    "blinkDuration",
    "bg",
    "custom",
    "cadenceMode",
    "cadenceSense",
    "autoAction",
    "actionMin",
    "actionMax",
    "actionDuration",
    "quietAction",
];
const isCheck            = (k) => $(k).type === "checkbox";
const defaults           = Object.fromEntries(settingIds.map((k) => [k, isCheck(k) ? $(k).checked : $(k).value]));
let   deviceRefreshToken = 0;
let   preferredDevice    = "",
      background         = "#303744";

// Queue persistence of current controller settings.
function saveSettings()
{
    queueSave();
    try {
        localStorage.setItem(
            settingsKey,
            JSON.stringify({
                values: Object.fromEntries(settingIds.map((k) => [k, isCheck(k) ? $(k).checked : $(k).value])),
                device: preferredDevice,
                background,
            })
        );
        $("saveStatus").textContent = "Saving preferences…";
    } catch (e) {
        $("saveStatus").textContent = "Browser storage unavailable; preferences apply for this session.";
    }
}

// Apply the selected preview background.
function applyBackground()
{
    $("stage").style.background = background;
}
try {
    const saved = JSON.parse(localStorage.getItem(settingsKey) || "null");
    if (saved) {
        for (const k of settingIds) {
            if (saved.values?.[k] !== undefined) {
                if (isCheck(k)) $(k).checked = !!saved.values[k];
                else            $(k).value   = saved.values[k];
            }
        }
        preferredDevice = typeof saved.device === "string" ? saved.device : "";
        background = /^(transparent|#[0-9a-f]{6})$/i.test(saved.background) ? saved.background : "#303744";
    }
} catch (e) {}

updateThresholds("tb");
applyBackground();

for (const k of settingIds)
    $(k).addEventListener("input", () => {
        if (k === "bg" || k === "custom") {
            background = $(k).value;
            applyBackground();
        }
        saveSettings();
    });

// Enumerate available audio input devices and preserve the selected device.
async function refreshDevices()
{
    if (!navigator.mediaDevices?.enumerateDevices) return;
    const token = ++deviceRefreshToken;
    try {
        const devices = (await navigator.mediaDevices.enumerateDevices()).filter(
            (d) => d.kind === "audioinput"
        );

        if (token !== deviceRefreshToken) return;

        const select = $("device");

        select.replaceChildren(new Option("System default", ""));

        let n = 0;
        for (const d of devices) {
            if (!d.deviceId || d.deviceId === "default") continue;
            select.add(new Option(d.label || "Microphone " + ++n, d.deviceId));
        }
        if (preferredDevice && !Array.from(select.options).some((o) => o.value === preferredDevice))
            select.add(new Option("Saved device (not currently listed)", preferredDevice));
        select.value = preferredDevice;
    } catch (e) {
        $("micstatus").textContent = "Device list unavailable: " + e.message;
    }
}

$("refreshDevices").onclick = refreshDevices;
$("device").onchange = () => {
    preferredDevice = $("device").value;
    saveSettings();
    if (micActive || pending) {
        stopMic();
        $("mic").click();
    }
};
navigator.mediaDevices?.addEventListener?.("devicechange", refreshDevices);
refreshDevices();

// Toggle the controller’s local OBS display mode.
function setObs(on)
{
    document.body.classList.toggle("obs", on);
    if (on) document.activeElement?.blur();
}
$("obs").onclick = () => setObs(true);
$("exitObs").onclick = () => setObs(false);
$("fullscreen").onclick = async () => {
    try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await document.documentElement.requestFullscreen();
    } catch (e) {
        $("saveStatus").textContent = "Fullscreen unavailable: " + e.message;
    }
};

document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
        setObs(false);
        return;
    }
    if (
        e.key.toLowerCase() === "o" &&
        !e.repeat &&
        !e.ctrlKey &&
        !e.altKey &&
        !e.metaKey &&
        !["INPUT", "SELECT", "TEXTAREA"].includes(e.target.tagName)
    )
        setObs(!document.body.classList.contains("obs"));
});

$("clearSettings").onclick = () => {
    stopMic();
    mouth = "idle";
    speaking = manualBlink = autoBlink = action = false;
    scheduleBlink(performance.now());
    for (const k of settingIds) {
        if (isCheck(k)) $(k).checked = defaults[k];
        else $(k).value = defaults[k];
    }
    preferredDevice = "";
    background = "#303744";
    updateThresholds("tb");
    applyBackground();
    refreshDevices();
    saveSettings();
    draw();
};

if (new URLSearchParams(location.search).get("obs") === "1") {
    background = "transparent";
    applyBackground();
    setObs(true);
}

// Supported sprite sets and ZIP import state.
const required     = ["idle", "blink", "talk_a", "talk_a_blink"],
      extra        = ["talk_b", "talk_b_blink", "talk_c", "talk_c_blink"];
let   importedUrls = [],
      importing    = false;

// Compute the ZIP entry checksum for integrity validation.
function crc32(a)
{
    let c = ~0;
    for (const b of a) {
        c ^= b;
        for (let i = 0; i < 8; i++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
    }
    return ~c >>> 0;
}

// Parse ZIP entries, decompress supported data and validate sprite contents.
async function unzipSprites(buffer)
{
    const a = new Uint8Array(buffer),
        v   = new DataView(buffer),
        u16 = (p) => v.getUint16(p, true),
        u32 = (p) => v.getUint32(p, true);
    let e = -1;
    for (let p = a.length - 22; p >= Math.max(0, a.length - 65557); p--) {
        if (u32(p) === 0x06054b50 && p + 22 + u16(p + 20) === a.length) {
            e = p;
            break;
        }
    }
    if (e < 0 || u16(e + 4) || u16(e + 6) || u16(e + 8) !== u16(e + 10))
        throw Error("Invalid or multi-disk ZIP");

    let   p = u32(e + 16),
          count = u16(e + 10),
          end   = p + u32(e + 12),
          total = 0;
    const out = {};

    if (count > 1000 || end !== e) throw Error("Unsupported ZIP directory");

    for (let i = 0; i < count; i++) {
        if (p + 46 > end || u32(p) !== 0x02014b50) throw Error("Invalid directory entry");

        const flags = u16(p + 8),
              method = u16(p + 10),
              crc = u32(p + 16),
              compressed = u32(p + 20),
              size = u32(p + 24),
              n = u16(p + 28),
              x = u16(p + 30),
              comment = u16(p + 32),
              offset = u32(p + 42);

        if (p + 46 + n + x + comment > end) throw Error("Truncated directory");

        const fullName = new TextDecoder().decode(a.subarray(p + 46, p + 46 + n));
        const name     = fullName.split("/").pop().toLowerCase();
        
        p += 46 + n + x + comment;
        
        const key = name.replace(/\.png$/, "");

        if (!name.endsWith(".png") || ![...required, ...extra, "action"].includes(key)) continue;
        if (out[key]) throw Error("Duplicate sprite: " + name);
        if (
            flags & 1 ||
            ![0, 8].includes(method) ||
            size > 64 * 1024 * 1024 ||
            (total += size) > 256 * 1024 * 1024
        )
            throw Error("Unsupported or oversized sprite: " + name);

        if (offset + 30 > u32(e + 16) || u32(offset) !== 0x04034b50) 
            throw Error("Invalid local header");

        const start = offset + 30 + u16(offset + 26) + u16(offset + 28);

        if (
            start > u32(e + 16) ||
            start + compressed > u32(e + 16) ||
            u16(offset + 6) !== flags ||
            u16(offset + 8) !== method ||
            new TextDecoder().decode(a.subarray(offset + 30, offset + 30 + u16(offset + 26))) !== fullName ||
            (!(flags & 8) &&
                (u32(offset + 14) !== crc || u32(offset + 18) !== compressed || u32(offset + 22) !== size))
        )
            throw Error("Truncated sprite");

        let bytes = a.slice(start, start + compressed);

        if (method === 8) {
            const reader = new Blob([bytes])
                .stream()
                .pipeThrough(new DecompressionStream("deflate-raw"))
                .getReader();

            let chunks = [],
                length = 0;

            try {
                while (true) {
                    const { done, value } = await reader.read();
                    if (done) break;
                    length += value.length;
                    if (length > size) throw Error("Inflated size exceeds declaration");
                    chunks.push(value);
                }
            } finally {
                await reader.cancel();
            }
            bytes = new Uint8Array(length);
            let pos = 0;
            for (const c of chunks) {
                bytes.set(c, pos);
                pos += c.length;
            }
        }
        if (bytes.length !== size || crc32(bytes) !== crc) 
            throw Error("CRC or size mismatch: " + name);
        if (bytes.length < 33 || ![137, 80, 78, 71, 13, 10, 26, 10].every((b, j) => bytes[j] === b))
            throw Error("Invalid PNG: " + name);
        out[key] = bytes;
    }
    if (p !== end) throw Error("Directory count mismatch");
    return out;
}

// Install decoded sprites and update the controller preview.
function installSet(next, urls, label)
{
    $("sprite").style.visibility = "visible";
    importedUrls                 = urls;

    for (const k of Object.keys(imgs)) 
        delete imgs[k];

    Object.assign(imgs, next);

    mouth       = "idle";
    action      = false;
    manualBlink = autoBlink = false;

    $("sprite").dataset.state = "";
    $("action").disabled      = !imgs.action;
    $("action").textContent   = imgs.action ? "Idle action" : "No idle action";
    $("packInfo").textContent = label;

    scheduleAction(performance.now());
    draw();
}

// Read an imported sprite archive and install the validated set.
async function loadPack(file)
{
    if (importing || !file) return;

    importing  = true;
    const urls = [];

    $("packStatus").textContent = "Validating ZIP…";

    try {
        if (file.size > 256 * 1024 * 1024) 
            throw Error("ZIP exceeds 256 MiB");

        const data = await unzipSprites(await file.arrayBuffer());

        for (const k of required) { 
            if (!data[k])
                throw Error("Missing " + k + ".png");
        }
        
        const complex = extra.some((k) => data[k]);
        
        if (complex && extra.some((k) => !data[k])) 
            throw Error("Incomplete complex expression set");

        if (!complex && data.action) 
            throw Error("Action requires complex set");

        const next = {};
        let   dims = "";

        for (const [k, b] of Object.entries(data)) {
            const h      = new DataView(b.buffer, b.byteOffset, b.byteLength),
                  w      = h.getUint32(16),
                  height = h.getUint32(20);
            if (
                h.getUint32(8) !== 13 ||
                h.getUint32(12) !== 0x49484452 ||
                !w ||
                !height ||
                w * height > 25000000
            )
                throw Error("Invalid or oversized canvas");

            const d = w + " × " + height;
            
            if (dims && dims !== d) 
                throw Error("Canvas dimensions differ");

            dims      = d;
            const url = URL.createObjectURL(new Blob([b], { type: "image/png" }));

            urls.push(url);
            const img = new Image();
            img.src   = url;

            await img.decode();
           
            if (img.naturalWidth !== w || img.naturalHeight !== height) 
                throw Error("Decoded canvas differs");

            next[k] = img;
        }
        const saved = await encodePack({ images: next, label: file.name });

        for (const [k, img] of Object.entries(next)) { 
            img.src = saved.images[k]; await img.decode(); 
        }
        for (const u of urls) 
            URL.revokeObjectURL(u);

        releaseActivityUrls();
        installSet(next, [], file.name + " · " + Object.keys(next).length + " sprites · " + dims);
        storeActivity();
        queueSave();

        $("packStatus").textContent = complex
            ? "Loaded complex set successfully."
            : "Loaded simple set. All speech levels map to Talk A.";
    } catch (e) {
        for (const u of urls) 
            URL.revokeObjectURL(u);

        $("packStatus").textContent = "Import rejected: " + e.message + " — previous set retained.";
    } finally {
        importing = false;
        $("packFile").value = "";
    }
}
$("packFile").onchange = (e) => loadPack(e.target.files[0]);

let nextAction = Infinity;

// Read a numeric action setting with a fallback.
function actionNumber(id, fallback)
{
    const el = $(id),
          v  = el.valueAsNumber;

    return Math.max(+el.min, Math.min(+el.max, Number.isFinite(v) ? v : fallback));
}

// Schedule the next blink using the configured timing range.
function scheduleBlink(t, changed)
{
    let lo = actionNumber("blinkMin", 2.5),
        hi = actionNumber("blinkMax", 5);

    if (lo > hi) {
        if (changed === "blinkMax") 
            lo = hi;
        else hi = lo;
    }

    $("blinkMin").value      = lo;
    $("blinkMax").value      = hi;
    $("blinkDuration").value = actionNumber("blinkDuration", 150);
    nextBlink                = $("auto").checked ? t + 1000 * (lo + Math.random() * (hi - lo)) : Infinity;
}
for (const k of ["auto", "blinkMin", "blinkMax", "blinkDuration"])
    $(k).addEventListener("change", () => {
        autoBlink = false;
        scheduleBlink(performance.now(), k);
        saveSettings();
    });

// Normalize action timing controls.
function normalizeAction(changed)
{
    let lo = actionNumber("actionMin", 15),
        hi = actionNumber("actionMax", 45);
    if (lo > hi) {
        if (changed === "actionMax") 
            lo = hi;
        else hi = lo;
    }
    $("actionMin").value      = lo;
    $("actionMax").value      = hi;
    $("actionDuration").value = actionNumber("actionDuration", 1.1);
    return [lo, hi];
}

// Choose the next automatic action time.
function scheduleAction(t)
{
    const [lo, hi] = normalizeAction();
    nextAction =
        $("autoAction").checked && imgs.action ? t + 1000 * (lo + Math.random() * (hi - lo)) : Infinity;
}

// Start a timed action when an action sprite is available.
function startAction(t)
{
    if (!imgs.action) return;
    action      = true;
    actionUntil = t + 1000 * actionNumber("actionDuration", 1.1);
    nextAction  = Infinity;
    draw();
}

// Advance automatic action scheduling and respect speech restrictions.
function updateAutoAction(t)
{
    const enabled = !!imgs.action && $("autoAction").checked;
    $("autoAction").disabled = !imgs.action;
    if (!enabled) {
        nextAction = Infinity;
        $("actionStatus").textContent = imgs.action ? "Automatic action off" : "No action sprite in this pack";
        return;
    }
    if (action) {
        $("actionStatus").textContent = "Action playing";
        return;
    }
    if (!Number.isFinite(nextAction)) 
        scheduleAction(t);
    if (t >= nextAction) {
        if ($("quietAction").checked && (speaking || mouth !== "idle" || (micActive && micState > 0))) {
            $("actionStatus").textContent = "Waiting for speech to finish";
            return;
        }
        startAction(t);
        return;
    }
    $("actionStatus").textContent = "Next action in " + Math.ceil((nextAction - t) / 1000) + " s";
}
for (const k of ["autoAction", "actionMin", "actionMax", "actionDuration", "quietAction"]) {
    $(k).addEventListener("change", () => {
        normalizeAction(k);
        scheduleAction(performance.now());
        saveSettings();
    })
}
for (const k of ["reset", "clearSettings"])
    $(k).addEventListener("click", () => scheduleAction(performance.now()));

// Per-activity action settings and sprite ownership.
const activityKeys  = ["autoAction", "actionMin", "actionMax", "actionDuration", "quietAction"];
const readActivity  = () => Object.fromEntries(activityKeys.map((k) => [k, isCheck(k) ? $(k).checked : $(k).value]));
const freshActivity = () => Object.fromEntries(activityKeys.map((k) => [k, defaults[k]]));
const activities    = new Map(
    ["Chatting", "Gaming", "Eating"].map((name) => [name, { pack: null, settings: freshActivity() }])
);
let activeActivity  = "Chatting";

// Release temporary object URLs for the active activity.
function releaseActivityUrls()
{
    for (const u of activities.get(activeActivity).pack?.urls || []) 
        URL.revokeObjectURL(u);
}

// Save current settings and sprites into the active activity.
function storeActivity()
{
    const a    = activities.get(activeActivity);
    a.pack     = { images: { ...imgs }, urls: [...importedUrls], label: $("packInfo").textContent };
    a.settings = readActivity();
    renderActivities();
}

// Refresh the activity selection controls.
function renderActivities()
{
    const box = $("stateButtons");
    box.replaceChildren();

    let i = 0;
    for (const [name, a] of activities) {
        const b       = document.createElement("button");
        b.textContent = name + (a.pack ? "" : " (empty)");
        b.setAttribute("aria-pressed", name === activeActivity);
        b.onclick     = () => switchActivity(name);
        box.append(b);
        i++;
    }

    $("activityStatus").textContent =
        "Selected: " +
        activeActivity +
        (!activities.get(activeActivity).pack ? " — import a sprite ZIP to activate this state." : "");

    $("removeState").disabled = activities.size <= 1 || importing;
}

// Store the outgoing activity and restore the selected activity.
function switchActivity(name)
{
    if (importing || !activities.has(name) || name === activeActivity) return;
    const old = activities.get(activeActivity);

    if (old) old.settings = readActivity();

    activeActivity = name;
    const a        = activities.get(name);

    for (const k of activityKeys) {
        if (isCheck(k)) $(k).checked = a.settings[k];
        else $(k).value              = a.settings[k];
    }

    if (a.pack) {
        installSet(a.pack.images, a.pack.urls, a.pack.label);
        $("sprite").style.visibility = "visible";
    } else {
        importedUrls = [];
        for (const k of Object.keys(imgs)) delete imgs[k];
        action       = false;
        mouth        = "idle";

        $("sprite").style.visibility = "hidden";
        $("sprite").dataset.state    = "";
        $("sprite").removeAttribute("src");
        $("state").textContent       = "";
        $("packInfo").textContent    = "No pack loaded";
        $("action").disabled         = true;
        $("action").textContent      = "No idle action";

        scheduleAction(performance.now());
    }

    renderActivities();

    $("packStatus").textContent = "";

    queueSave();
}
$("addState").onclick = () => {
    if (importing) return;

    const name = $("newState").value.trim();

    if (!name || activities.has(name)) {
        $("activityStatus").textContent = "Enter a unique state name.";
        return;
    }
    activities.set(name, { pack: null, settings: freshActivity() });

    $("newState").value = "";

    switchActivity(name);
};
$("removeState").onclick = () => {
    if (importing || activities.size <= 1) return;

    const old = activeActivity;

    if (!confirm("Remove " + old + " and its loaded pack?")) return;

    releaseActivityUrls();
    switchActivity([...activities.keys()].find((k) => k !== old));
    activities.delete(old);
    renderActivities();
    queueSave();
};
document.addEventListener("keydown", (e) => {
    if (
        e.repeat ||
        e.ctrlKey ||
        e.altKey ||
        e.metaKey ||
        ["INPUT", "SELECT", "TEXTAREA"].includes(e.target.tagName)
    )
        return;
    if (/^F[123]$/.test(e.key)) {
        e.preventDefault();
        switchActivity([...activities.keys()][+e.key.slice(1) - 1]);
    }
});

renderActivities();

$("openOutput").onclick = () => window.open("/output", "EPPL-output");

// Server publication state and immutable image references.
const imageRefs         = new WeakMap();
let   publishedRevision = null;
let   serverEpoch       = null,
      published         = null,
      publishedKey      = null,
      busy              = false;

// Publish changed packs and sprite state; detect server restarts and retry using polling.
async function syncOutput()
{
    if (busy) return;
    busy = true;
    try {
        const snapshot  = { ...imgs },
              key       = $("sprite").dataset.state,
              signature = Object.values(snapshot)
                .map((i) => i.src)
                .join("|");

        const remote = await (await fetch("/state", { cache: "no-store" })).json();

        if (remote.epoch !== serverEpoch) {
            published    = null;
            publishedKey = null;
            serverEpoch  = remote.epoch;
        }
        if (signature !== published || remote.revision !== publishedRevision) {
            const pack = {};

            for (const [k, img] of Object.entries(snapshot)) {
                if (imageRefs.has(img)) 
                    pack[k] = imageRefs.get(img);
                else if (img.src.startsWith(location.origin + "/packs/")) 
                    pack[k] = new URL(img.src).pathname;
                else if (img.src.startsWith("data:")) 
                    pack[k] = img.src;
                else {
                    const blob    = await (await fetch(img.src)).blob();
                    pack[k]       = await new Promise((resolve, reject) => {
                        const r   = new FileReader();
                        r.onload  = () => resolve(r.result);
                        r.onerror = reject;
                        r.readAsDataURL(blob);
                    });
                }
            }
            const r = await fetch("/pack", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(pack),
            });

            if (!r.ok) throw Error("Pack sync failed");

            publishedRevision = (await r.json()).revision;
            published         = signature;
            publishedKey      = null;
        }
        if (key !== publishedKey) {
            const r = await fetch("/state", { method: "POST", body: JSON.stringify({ key }) });

            if (!r.ok) throw Error("State sync failed");

            publishedKey = key;
        }
    } catch (e) {
        published    = null;
        publishedKey = null;
    } finally {
        busy = false;
        setTimeout(syncOutput, 50);
    }
}

let saveTimer,
    saving = false,
    dirty  = false,
    ready  = false;

// Debounce preference writes until initialization is complete.
function queueSave()
{
    if (!ready) return;
    dirty     = true;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(persist, 300);
}

const storedPacks = new WeakMap();

// Reuse stored image references or upload new binary sprite data.
async function encodePack(pack)
{
    if (!pack) return null;
    if (storedPacks.has(pack)) 
        return storedPacks.get(pack);

    const out = {};
    for (const [k, i] of Object.entries(pack.images)) {
        if (imageRefs.has(i)) 
            out[k] = imageRefs.get(i);
        else if (i.src.startsWith(location.origin + "/packs/")) 
            out[k] = new URL(i.src).pathname;
        else if (i.src.startsWith("data:")) 
            out[k] = i.src;
        else {
            out[k] = await new Promise(async (resolve, reject) => {
                try {
                    const r = new FileReader();
                    r.onload = () => resolve(r.result);
                    r.onerror = reject;
                    r.readAsDataURL(await (await fetch(i.src)).blob());
                } catch (e) {
                    reject(e);
                }
            });
        }
    }
    const r = await fetch("/store-pack", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(out) });

    if (!r.ok) throw Error("Pack storage failed");

    const result = { images: await r.json(), label: pack.label };

    for (const [k, i] of Object.entries(pack.images)) 
        imageRefs.set(i, result.images[k]);

    storedPacks.set(pack, result);
    return result;
}

// Save a snapshot of all activities and settings, retrying failed writes.
async function persist() 
{
    if (saving || !dirty) return;

    saving = true;
    dirty = false;

    try {
        activities.get(activeActivity).settings = readActivity();
        
        const snapshot = {
            values:      Object.fromEntries(settingIds.map((k) => [k, isCheck(k) ? $(k).checked : $(k).value])),
            obsInput:    obsSelected,
            obsPassword: $("obsRemember").checked ? $("obsPassword").value : "",
            device:      preferredDevice,
            background,
            active:      activeActivity,
            activities:  [],
        }; 

        for (const [name, a] of [...activities].map(([n, a]) => [n, { settings: { ...a.settings }, pack: a.pack }]))
            snapshot.activities.push({ name, settings: { ...a.settings }, pack: await encodePack(a.pack) });

        const r = await fetch("/preferences", {
            method:  "POST",
            headers: { "Content-Type": "application/json" },
            body:    JSON.stringify(snapshot),
        });

        if (!r.ok) throw Error("Save failed");

        $("saveStatus").textContent = "Saved on server.";
    } catch (e) {
        dirty = true;
        $("saveStatus").textContent = "Save failed; retrying.";
    } finally {
        saving = false;

        if (dirty) saveTimer = setTimeout(persist, 1000);
    }
}

// Restore saved preferences and decoded sprites before starting animation and synchronization.
async function boot()
{
    try {
        const r = await fetch("/preferences");

        if (!r.ok) throw Error("Load failed");

        const p = await r.json();

        if (p) {
            const restored = new Map();
            for (const a of p.activities) {
                let pack = null;
                if (a.pack) {
                    const images = {};
                    for (const [k, v] of Object.entries(a.pack.images)) {
                        const i = new Image();
                        i.src = v;
                        await i.decode();
                        images[k] = i;
                    }
                    pack = { images, urls: [], label: a.pack.label };
                }
                restored.set(a.name, { pack, settings: a.settings });
            }
            
            if (!restored.has(p.active)) 
                throw Error("Invalid active state");
            
            for (const k of settingIds) {
                if (p.values[k] !== undefined) {
                    if (isCheck(k)) $(k).checked = !!p.values[k];
                    else $(k).value = p.values[k];
                }
            }

            obsSelected      = typeof p.obsInput === "string" ? p.obsInput : "";

            $("obsPassword").value = $("obsRemember").checked ? p.obsPassword || "" : "";
            
            preferredDevice = p.device || "";
            background      = p.background || "#303744";
            activities.clear();
            
            for (const k of ["Chatting", "Gaming", "Eating"])
                if (restored.has(k)) activities.set(k, restored.get(k));
            
            for (const [k, v] of restored) if (!activities.has(k)) 
                activities.set(k, v);

            activeActivity = "";
            switchActivity(p.active);
            updateThresholds("tb");
            applyBackground();
            refreshDevices();
        }
    } catch (e) {
        $("saveStatus").textContent = "Restore failed: " + e.message;
        return;
    }

    ready = true;
    updateAudioUI();
    scheduleBlink(performance.now());
    normalizeAction();
    scheduleAction(performance.now());
    draw();
    requestAnimationFrame(tick);
    syncOutput();
}
// OBS WebSocket connection and audio meter state.
let obsSocket    = null,
    obsWanted    = false,
    obsReady     = false,
    obsRetry     = null,
    obsWatch     = null,
    obsRms       = 0,
    obsMeterTime = -Infinity,
    obsSelected  = "",
    obsDelay     = 1000;

// Reflect the selected audio backend in the controller.
function updateAudioUI()
{
    const on = $("audioBackend").value === "obs";

    $("obsAudio").hidden         = !on;
    $("device").disabled         = on;
    $("refreshDevices").disabled = on;
    $("mic").textContent         = on ? "Connect OBS audio" : "Enable microphone";

    const sel = $("obsInput");
    
    if (obsSelected && !Array.from(sel.options).some((o) => o.value === obsSelected))
        sel.add(new Option(obsSelected + " (saved)", obsSelected));
    
    sel.value = obsSelected;
}

// Stop OBS audio and cancel pending connection work.
function stopObsAudio()
{
    obsWanted = obsReady = false;

    clearTimeout(obsRetry);
    clearTimeout(obsWatch);

    const ws  = obsSocket;
    obsSocket = null;

    if (ws) ws.close();

    obsRms       = 0;
    obsMeterTime = -Infinity;

    $("obsStatus").textContent = "Disconnected";
}

// Compute the SHA-256 hash used by OBS WebSocket authentication.
async function obsHash(s)
{
    const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
    return btoa(String.fromCharCode(...bytes));
}

// Update the list of OBS audio inputs.
function obsSources(names)
{
    const sel = $("obsInput");
    
    sel.replaceChildren(new Option("Select audio source", ""));
    
    for (const n of [...new Set(names)].sort()) 
        sel.add(new Option(n, n));
    
    if (obsSelected && !names.includes(obsSelected))
        sel.add(new Option(obsSelected + " (unavailable)", obsSelected));
    
    sel.value = obsSelected;
}

// Enable OBS audio and initiate the connection.
function startObsAudio()
{
    obsWanted = true;
    obsDelay  = 1000;
    speaking  = false;
    mouth     = "idle";
    
    $("mic").textContent = "Disconnect OBS audio";
    $("mic").setAttribute("aria-pressed", "true");
    
    connectObsAudio();
}

// Handle OBS WebSocket identification, input discovery, meter events and reconnect backoff.
function connectObsAudio()
{
    if (!obsWanted) return;
    
    const port = Number($("obsPort").value);
    
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
        stopMic();
        $("obsStatus").textContent = "Invalid OBS port";
        return;
    }
    const ws  = new WebSocket("ws://127.0.0.1:" + port);
    obsSocket = ws;
    obsReady  = false;
    
    $("obsStatus").textContent = "Connecting…";
    
    const current = () => obsWanted && obsSocket === ws;
    const send    = (op, d) => ws.send(JSON.stringify({ op, d }));
    let   names   = [];
    clearTimeout(obsWatch);
    
    obsWatch = setTimeout(() => {
        if (current() && !obsReady) ws.close();
    }, 8000);
    
    ws.onmessage = async (e) => {
        if (!current()) return;
        try {
            const { op, d } = JSON.parse(e.data);

            if (op === 0) {
                const identify = { rpcVersion: 1, eventSubscriptions: (1 << 3) | (1 << 16) };

                if (d.authentication) {
                    const secret            = await obsHash($("obsPassword").value + d.authentication.salt);
                    identify.authentication = await obsHash(secret + d.authentication.challenge);
                }
                if (current()) send(1, identify);
            } else if (op === 2) {
                clearTimeout(obsWatch);

                obsReady = true;
                obsDelay = 1000;

                $("obsStatus").textContent = "Connected — select audio source";

                send(6, { requestType: "GetInputList", requestId: "inputs" });
            } else if (op === 7 && d.requestId === "inputs" && d.requestStatus?.result) {
                names = d.responseData.inputs.map((i) => i.inputName);

                obsSources(names);
            } else if (op === 5) {
                if (d.eventType === "InputVolumeMeters") {
                    const inputs = d.eventData.inputs || [];
                    const found  = inputs.find((i) => i.inputName === obsSelected);
                    const levels = (found?.inputLevelsMul || [])
                        .map((c) => c[0])
                        .filter((x) => Number.isFinite(x) && x >= 0);

                    obsRms       = levels.length ? Math.min(1, Math.max(...levels)) : 0;
                    obsMeterTime = performance.now();

                    $("obsStatus").textContent = found
                        ? "Connected — " + obsSelected
                        : obsSelected
                            ? "Waiting for selected audio source"
                            : "Connected — select audio source";
                    for (const i of inputs)
                        if (!names.includes(i.inputName)) {
                            names.push(i.inputName);
                            obsSources(names);
                        }
                } else if (["InputCreated", "InputRemoved", "InputNameChanged"].includes(d.eventType)) {
                    if (d.eventType === "InputNameChanged" && d.eventData.oldInputName === obsSelected) {
                        obsSelected = d.eventData.inputName;
                        saveSettings();
                    }
                    send(6, { requestType: "GetInputList", requestId: "inputs" });
                }
            }
        } catch (err) {
            if (current()) {
                $("obsStatus").textContent = "OBS protocol error";
                ws.close();
            }
        }
    };
    ws.onclose = (e) => {
        if (!current()) return;

        clearTimeout(obsWatch);

        obsReady     = false;
        obsRms       = 0;
        obsMeterTime = -Infinity;
        mouth        = "idle";

        if (e.code === 4009) {
            stopMic();
            $("obsStatus").textContent = "Authentication failed — check password and reconnect";
            return;
        }
        $("obsStatus").textContent = "Disconnected — retrying";

        obsRetry = setTimeout(connectObsAudio, obsDelay);
        obsDelay = Math.min(15000, obsDelay * 2);
    };
    ws.onerror = () => {
        if (current()) $("obsStatus").textContent = "Connection error — check OBS WebSocket server";
    };
}
$("audioBackend").addEventListener("change", () => {
    stopMic();
    mouth = "idle";
    updateAudioUI();
    saveSettings();
});
$("obsInput").onchange = () => {
    obsSelected  = $("obsInput").value;
    obsRms       = 0;
    obsMeterTime = -Infinity;
    saveSettings();
};
for (const id of ["obsPort", "obsPassword", "obsRemember"])
    $(id).addEventListener("change", () => {
        saveSettings();
        if (obsWanted && id !== "obsRemember") {
            stopMic();
            startObsAudio();
        }
    });
$("clearSettings").addEventListener("click", () => {
    obsSelected = "";
    $("obsPassword").value = "";
    obsSources([]);
    updateAudioUI();
    saveSettings();
});

// Save pending preferences and gracefully terminate the server.
async function endSession() {
    if (!confirm("End the current Session?")) {
        return;
    }
    const button       = $("endSession");
    button.disabled    = true;
    button.textContent = "Ending Session ...";

    try {
        if (!ready) {
            throw new Error("Controller is not ready.")
        }
        // Allow any active preference write to finish.
        clearTimeout(saveTimer);

        while (saving) {
            await new Promise(resolve => setTimeout(resolve, 50))
        }
        // flush the latest preferences before sshutting down.
        clearTimeout(saveTimer);

        dirty = true;

        await persist();
        if (dirty) {
            throw new Error("Unable to save preferences!");
        }
        // Request graceful server termination.
        const response = await fetch("/shutdown", {
            method:  "POST",
            headers: {"Content-Type": "application/json"},
            body:    "{}"
        });

        if (!response.ok) {
            throw new Error("Server rejected shutdown request.");
        }
        // Release microphone and OBS audio resource
        stopMic();

        button.textContent          = "Session Ended";
        $("saveStatus").textContent = "Session ended succesfully.";
    } catch (e) {
        button.disabled    = false;
        button.textContent = "EndSession";
        alert(e.message);
    }
}
$("endSession").addEventListener("click", endSession);

boot();
