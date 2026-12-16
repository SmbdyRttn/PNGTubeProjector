/*
 * PNGTubeProjector/source/output/script.js
 *
 * Script for Output Source of Application
 * 
 * Copyright (c) 2026 SmbdyRttn All rights reserved.
 * BSD-1-Clause
 */
let epoch = null, rev = -1, images = {}, shown = "";

// Poll the server, decode a new pack before publishing it, and hide stale output on failure.
async function tick()
{
    try {
        const s = await (await fetch("/state", { cache: "no-store" })).json();
        if (s.epoch !== epoch || s.revision !== rev) {
            const next = {};

            await Promise.all(s.keys.map(async k => {
                const i = new Image;
                i.src   = s.images[k];
                await i.decode();
                next[k] = i;
            }));
            images = next;
            rev    = s.revision;
            epoch  = s.epoch;
            shown  = "";
        }
        const el = document.getElementById("sprite");
        if (images[s.key]) {
            if (shown !== s.key) {
                el.src = images[s.key].src;
                shown  = s.key;
            }
            el.style.visibility = "visible";
        } else el.style.visibility = "hidden";
    } catch (e) { document.getElementById("sprite").style.visibility = "hidden"; } finally {
        setTimeout(tick, 50);
    }
}
tick();