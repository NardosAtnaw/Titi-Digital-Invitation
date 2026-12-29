/* ─── AUDIO CONTEXT ──────────────────────────────────────────── */
let audioCtx = null;

function initAudioContext() {
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx.state === 'suspended') audioCtx.resume();
}

/* ─── SYNTHETIC SOUNDS ──────────────────────────────────────── */

// Wax crack — short high-freq burst
function playCrackSound() {
    initAudioContext();
    const dur = 0.09;
    const sr = audioCtx.sampleRate;
    const buf = audioCtx.createBuffer(1, sr * dur, sr);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 4);
    }
    const src = audioCtx.createBufferSource();
    src.buffer = buf;
    const filter = audioCtx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 1200;
    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(1.4, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
    src.connect(filter); filter.connect(gain); gain.connect(audioCtx.destination);
    src.start();
}

// Paper slide — bandpass brown noise sweep
function playPaperSlide() {
    initAudioContext();
    const dur = 2.2;
    const sr = audioCtx.sampleRate;
    const buf = audioCtx.createBuffer(1, sr * dur, sr);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.05 * white) / 1.05;
        data[i] = last;
    }
    const src = audioCtx.createBufferSource();
    src.buffer = buf;
    const filter = audioCtx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(800, audioCtx.currentTime);
    filter.frequency.linearRampToValueAtTime(1400, audioCtx.currentTime + dur);
    filter.Q.value = 1.8;
    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(0.22, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
    src.connect(filter); filter.connect(gain); gain.connect(audioCtx.destination);
    src.start();
}

/* ─── MUSIC CONTROLLER (removed — audio widget deleted) ─────── */

/* ─── GOLD PARTICLE CANVAS ───────────────────────────────────── */
const canvas = document.getElementById('particles-canvas');
const ctx = canvas.getContext('2d');
let particles = [];

function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
}
resizeCanvas();
window.addEventListener('resize', resizeCanvas);

function spawnParticle(x, y, burst) {
    const speed = burst
        ? (Math.random() * 5 + 2)
        : (Math.random() * 0.8 + 0.2);
    const angle = burst
        ? Math.random() * Math.PI * 2
        : -Math.PI / 2 + (Math.random() - 0.5) * 1.0;
    return {
        x: x !== undefined ? x : Math.random() * canvas.width,
        y: y !== undefined ? y : Math.random() * canvas.height + 100,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        alpha: burst ? 1 : Math.random() * 0.7 + 0.15,
        size: burst ? (Math.random() * 5 + 2) : (Math.random() * 3 + 1),
        decay: burst ? 0.025 : 0.003,
        phase: Math.random() * Math.PI * 2,
        lifetime: 0,
    };
}

// Seed ambient particles
for (let i = 0; i < 55; i++) particles.push(spawnParticle());

function animateParticles() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    particles = particles.filter(p => p.alpha > 0.01);

    // Replenish ambient
    while (particles.filter(p => !p.burst).length < 55) {
        particles.push(spawnParticle());
    }

    particles.forEach(p => {
        p.lifetime++;
        p.x += p.vx + Math.sin(p.phase + p.lifetime * 0.03) * 0.35;
        p.y += p.vy;
        p.alpha -= p.decay;
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.alpha);
        const grd = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size);
        grd.addColorStop(0, '#FCF6BA');
        grd.addColorStop(.5, '#BF953F');
        grd.addColorStop(1, 'transparent');
        ctx.fillStyle = grd;
        ctx.shadowBlur = 5;
        ctx.shadowColor = '#BF953F';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Recycle ambient particles that go off screen
        if (!p.burst && p.y < -10) {
            p.y = canvas.height + 10;
            p.x = Math.random() * canvas.width;
            p.alpha = Math.random() * 0.6 + 0.15;
        }
    });

    requestAnimationFrame(animateParticles);
}
requestAnimationFrame(animateParticles);


/* ─── LOCATION JOURNEY — SCROLL-DRIVEN S-CURVE ANIMATION ─── */
(function initJourneyPath() {
    const section = document.getElementById('location-journey');
    const wrap = document.getElementById('journey-track-wrap');
    const track = document.getElementById('journey-track');
    const dot = document.getElementById('journey-dot');
    const dotGlow = document.getElementById('journey-dot-glow');
    const rows = document.querySelectorAll('.j-row');

    if (!section || !track) return;

    let pathLength = 0;

    function setupPath() {
        try {
            pathLength = track.getTotalLength();
            track.style.strokeDasharray = pathLength;
            track.style.strokeDashoffset = pathLength;
        } catch (e) {
            console.warn('SVG path length setup delayed:', e);
        }
        onScroll();
    }

    function onScroll() {
        if (!wrap || pathLength === 0) return;

        const wrapRect = wrap.getBoundingClientRect();
        const vh = window.innerHeight;
        const wrapH = wrap.offsetHeight;

        const raw = 1 - (wrapRect.bottom - vh * 0.25) / (wrapH + vh * 0.5);
        const progress = Math.min(1, Math.max(0, raw));

        const drawLength = pathLength * progress;
        track.style.strokeDashoffset = pathLength - drawLength;

        if (dot && dotGlow) {
            try {
                const pt = track.getPointAtLength(drawLength);
                dot.setAttribute('cx', pt.x);
                dot.setAttribute('cy', pt.y);
                dotGlow.setAttribute('cx', pt.x);
                dotGlow.setAttribute('cy', pt.y);
            } catch (e) { }
        }

        rows.forEach((row, i) => {
            const threshold = (i * 0.18);
            if (progress >= threshold) {
                row.classList.add('visible');
            }
        });
    }

    requestAnimationFrame(setupPath);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', setupPath, { passive: true });
})();

/* ─── ENVELOPE SPLIT OPEN ANIMATION ─────────────────────────── */
const envOverlay = document.getElementById('envelope-overlay');
const envTop = document.getElementById('env-top-wrapper');
const envBottom = document.getElementById('env-bottom');
const waxSeal = document.getElementById('wax-seal');
const extSection = document.getElementById('invitation-page');

let opened = false;

envOverlay.addEventListener('click', () => {
    if (opened) return;
    opened = true;

    // Immediately reveal invitation content behind splitting envelope
    extSection.classList.add('active');

    // Get seal position for burst
    const rect = waxSeal.getBoundingClientRect();
    const sealX = rect.left + rect.width / 2;
    const sealY = rect.top + rect.height / 2;

    // 1. Sounds
    initAudioContext();
    playCrackSound();
    setTimeout(playPaperSlide, 100);

    // 2. Burst of gold particles from seal
    for (let i = 0; i < 45; i++) {
        const p = spawnParticle(
            sealX + (Math.random() - .5) * 20,
            sealY + (Math.random() - .5) * 20,
            true
        );
        p.burst = true;
        particles.push(p);
    }

    // 3. Wax seal fades out smoothly
    gsap.to(waxSeal, {
        scale: 1.1,
        opacity: 0,
        duration: 0.6,
        ease: 'power1.out',
    });

    // 4. TOP PANEL — slides upward slowly and gracefully
    gsap.to(envTop, {
        y: '-100%',
        duration: 2.2,
        delay: 0.1,
        ease: 'power2.inOut',
    });

    // 5. BOTTOM PANEL — slides downward slowly and gracefully
    gsap.to(envBottom, {
        y: '100%',
        duration: 2.2,
        delay: 0.1,
        ease: 'power2.inOut',
    });

    // 6. OVERLAY — fade out overlay to complete transition
    gsap.to(envOverlay, {
        opacity: 0,
        duration: 1.2,
        delay: 1.3,
        ease: 'power2.inOut',
        onComplete: () => {
            envOverlay.style.pointerEvents = 'none';
            envOverlay.style.display = 'none';
            document.body.style.overflow = '';
        }
    });
});

/* ─── SCROLL-REVEAL FOR EXTENDED SECTIONS ────────────────────── */
function setupScrollReveals() {
    if (!window.ScrollTrigger) return;
    gsap.registerPlugin(ScrollTrigger);

    document.querySelectorAll('.extended-section').forEach(el => {
        ScrollTrigger.create({
            trigger: el,
            start: 'top 82%',
            onEnter: () => el.classList.add('reveal'),
        });
    });
}

/* ─── COUNTDOWN TIMER ─────────────────────────────────────────── */
function updateCountdown() {
    const wedding = new Date('2027-01-09T13:00:00');
    const now = new Date();
    const diff = wedding - now;

    if (diff <= 0) {
        document.getElementById('days').textContent = '00';
        document.getElementById('hours').textContent = '00';
        document.getElementById('minutes').textContent = '00';
        document.getElementById('seconds').textContent = '00';
        return;
    }

    const d = Math.floor(diff / 86400000);
    const h = Math.floor((diff % 86400000) / 3600000);
    const m = Math.floor((diff % 3600000) / 60000);
    const s = Math.floor((diff % 60000) / 1000);

    document.getElementById('days').textContent = String(d).padStart(2, '0');
    document.getElementById('hours').textContent = String(h).padStart(2, '0');
    document.getElementById('minutes').textContent = String(m).padStart(2, '0');
    document.getElementById('seconds').textContent = String(s).padStart(2, '0');
}
updateCountdown();
setInterval(updateCountdown, 1000);

/* ─── RSVP FORM HANDLER ──────────────────────────────────────── */
function handleRSVPSubmit(e) {
    e.preventDefault();
    const name = document.getElementById('rsvp-name').value.trim();
    const attending = document.querySelector('input[name="attendance"]:checked')?.value === 'attending';
    const overlay = document.getElementById('rsvp-success-overlay');
    const msg = document.getElementById('success-message');

    const template = attending
        ? (i18nData[currentLang]?.rsvp_success_attending || `Wonderful, ${name}! We're so excited to have you join us on January 9th.`)
        : (i18nData[currentLang]?.rsvp_success_declining || `We'll miss you dearly, ${name}. Thank you for letting us know.`);

    msg.textContent = template.replace('{name}', name);
    overlay.classList.add('active');
}

/* ─── COPY GIFT ACCOUNT NUMBER ───────────────────────────────── */
function copyGiftAccount() {
    const accEl = document.getElementById('gift-account-number');
    const btn = document.getElementById('gifts-copy-btn');
    if (!accEl || !btn) return;

    const text = accEl.textContent.trim();
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).catch(() => {});
    }

    const copiedText = i18nData[currentLang]?.gifts_copied || 'Copied!';
    const defaultText = i18nData[currentLang]?.gifts_copy_btn || 'Copy Account Number';
    btn.textContent = copiedText;
    setTimeout(() => {
        btn.textContent = defaultText;
    }, 2000);
}

/* ─── THANK YOU CARD — INSTANT DOWNLOAD BOTH IMAGES ─────────────── */
function downloadThankyouCards() {
    const btn = document.getElementById('ty-download-all');
    if (!btn) return;

    // Button loading state feedback
    const origHTML = btn.innerHTML;
    btn.innerHTML = `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8"
        stroke-linecap="round" stroke-linejoin="round" style="width:17px;height:17px;animation:spin 1s linear infinite;">
        <path d="M10 2v11M6 9l4 4 4-4M3 15v2a1 1 0 001 1h12a1 1 0 001-1v-2"/></svg>
        Downloading…`;
    btn.disabled = true;

    // Convert an <img> element into a base64 Data URL so browser forces download instead of opening image
    function getCanvasDataUrl(imgElement) {
        try {
            if (!imgElement) return null;
            const canvas = document.createElement('canvas');
            canvas.width = imgElement.naturalWidth || 1200;
            canvas.height = imgElement.naturalHeight || 1800;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(imgElement, 0, 0, canvas.width, canvas.height);
            return canvas.toDataURL('image/jpeg', 0.95);
        } catch (e) {
            return null;
        }
    }

    // Trigger instant programmatic download via anchor click
    function triggerDownload(dataUrlOrPath, filename) {
        const a = document.createElement('a');
        a.style.display = 'none';
        a.href = dataUrlOrPath;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        setTimeout(() => {
            if (document.body.contains(a)) {
                document.body.removeChild(a);
            }
        }, 500);
    }

    const img1 = document.getElementById('tycard-img-1');
    const img2 = document.getElementById('tycard-img-2');

    const dataUrl1 = getCanvasDataUrl(img1);
    const dataUrl2 = getCanvasDataUrl(img2);

    // Download Front card (Card 1) instantly
    triggerDownload(dataUrl1 || 'Card 1.jpg', 'ThankYouCard_Front.jpg');

    // Download Back card (Card 2) after brief delay
    setTimeout(() => {
        triggerDownload(dataUrl2 || 'Card2.jpg', 'ThankYouCard_Back.jpg');

        setTimeout(() => {
            btn.innerHTML = origHTML;
            btn.disabled = false;
        }, 500);
    }, 400);
}

/* ─── INTERNATIONALIZATION (I18N) ───────────────────────────── */
const i18nData = {
    en: {
        groom_name: "Hiskyas Wondimu",
        bride_name: "Tehtina Melkamu",
        couple_names: "Hiskyas Wondimu &amp; Tehtina Melkamu",
        envelope_sub: "With great joy and gratitude, we cordially invite you to celebrate the wedding ceremony of",
        invitation_body: '“This is the day that the Lord has made; let us rejoice and be glad in it.”<br><strong>Psalm 118:24</strong><br><br>We warmly invite you to join us with your family and loved ones as we witness their marriage covenant and share in this joyful occasion.',
        std_main_title: "SAVE THE DATE",
        std_main_desc: 'The wedding ceremony will take place on:<br><strong>Saturday, January 9, 2027</strong><br>At <strong>1:00 PM (7:00 local Ethiopian time)</strong><br>International Evangelical Church (IEC)<br>Sarbet, opposite Kings Hotel, Addis Ababa.',
        cal_month: "JANUARY 2027",
        cal_mo: "Mo",
        cal_tu: "Tu",
        cal_we: "We",
        cal_th: "Th",
        cal_fr: "Fr",
        cal_sa: "Sa",
        cal_su: "Su",
        days: "Days",
        hours: "Hrs",
        minutes: "Mins",
        seconds: "Secs",
        program_title: "Our Church Program of the Day",
        p1_title: "Welcoming the Bride",
        p1_time: "1:00 PM (7:00 LT)",
        p1_desc: "Welcoming the bride and guests into the sanctuary",
        p2_title: "Worship &amp; Preaching",
        p2_desc: "Praise, worship, and the Word of God",
        p3_title: "Vow &amp; Worship",
        p3_desc: "Exchanging sacred vows in praise and worship",
        p4_title: "Picture Time",
        p4_desc: "Capturing joyful memories with family and loved ones",
        program_venue_title: "Event Location",
        program_venue_desc: 'Our wedding ceremony will be held at:<br><strong>International Evangelical Church (IEC)</strong><br>Sarbet, opposite Kings Hotel, Addis Ababa.',
        program_route_btn: "GET DIRECTIONS",
        journey_sub_title: "Our Day Journey",
        journey_schedule_label: "JANUARY 9, 2027  PROGRAM SCHEDULE",
        j1_title: "BRIDE'S PREPARATION",
        j1_time: "9:00 AM",
        j1_desc: "The Bride and Groom's Preparation &amp; Departure",
        j2_title: "GROOM'S PREPARATION",
        j2_time: "9:00 AM",
        j2_desc: "The Bride and Groom's Preparation &amp; Departure",
        bride_loc_btn: "Bride's Location",
        groom_loc_btn: "Groom's Location",
        j3_title: "WEDDING PROCESSION",
        j3_time: "12:00 PM",
        j3_desc: "The wedding procession begins",
        j4_title: "WEDDING CEREMONY",
        j4_time: "1:00 PM",
        j4_desc: "Wedding Ceremony at International Evangelical Church (IEC)",
        j5_title: "CELEBRATION",
        j5_time: "After Ceremony",
        j5_desc: "Sharing in this joyful occasion with family and loved ones",
        venue_title: "The Venue",
        venue_name: "International Evangelical Church (IEC)",
        venue_address: "Sarbet, opposite Kings Hotel, Addis Ababa.",
        gifts_title: "Gifts &amp; Love",
        gifts_desc: "Your presence is the greatest gift of all. For gifts and to show some love, donate here:",
        gifts_account_label: "Account Name",
        gifts_bank_label: "Commercial Bank of Ethiopia (CBE)",
        gifts_copy_btn: "Copy Account Number",
        gifts_copied: "Copied!",
        gallery_title: "Our Moments",
        gallery_subtitle: "A glimpse of our journey together",
        rsvp_title: "Kindly RSVP",
        rsvp_subtitle: "Please respond by December 31, 2026",
        label_fullname: "Full Name",
        label_email: "Email Address",
        radio_accepts: "Joyfully Accepts",
        radio_declines: "Regretfully Declines",
        option_1guest: "1 Guest",
        option_2guests: "2 Guests (Maximum)",
        label_guests: "Number of Guests",
        label_wishes: "Wishes / Dietary Notes",
        rsvp_submit: "Send Response",
        rsvp_success_title: "Thank You!",
        rsvp_success_attending: "Wonderful, {name}! We're so excited to have you join us on January 9th.",
        rsvp_success_declining: "We'll miss you dearly, {name}. Thank you for letting us know.",
        thankyou_title: "Thank You Card",
        thankyou_subtitle: "A small token of our gratitude — print or share with love",
        thankyou_btn: "Download Thank You Card",
        closing_love: "With love and respect,",
        closing_address: "Sarbet, Addis Ababa · Ethiopia",
        wax_title: "Click to open"
    },
    am: {
        groom_name: "እስቅያስ ወንድሙ",
        bride_name: "ትህትና መልካሙ",
        couple_names: "እስቅያስ ወንድሙ እና ትህትና መልካሙ",
        envelope_sub: "በታላቅ ደስታ እና ምስጋና የሰርግ ሥነ-ሥርዓታችንን እንድታከብሩ በአክብሮት ጋብዘንዎታል",
        invitation_body: "«ይህች ቀን እግዚአብሔር የሠራት ናት፤ በእርስዋ ደስ ይበለን ሐሤትም እናድርግ።»<br><strong>መዝሙረ ዳዊት 118:24</strong><br><br>የቃል ኪዳናቸውን ምስክርነት ለመካፈል እና በዚህ አስደሳች በዓል ላይ ከቤተሰብዎ እና ከወዳጆችዎ ጋር አብረውን እንዲሆኑ በፍቅር እንጋብዛለን።",
        std_main_title: "ቀኑን ይያዙ",
        std_main_desc: 'የሰርጉ ሥነ-ሥርዓት የሚከናወነው፡<br><strong>ቅዳሜ ጥር 1 ቀን 2019 ዓ.ም (January 9, 2027)</strong><br>ከቀኑ <strong>7:00 ሰዓት (1:00 PM)</strong><br>ኢንተርናሽናል ኢቫንጄሊካል ቤተክርስቲያን (IEC)<br>ሳርቤት ከኪንግስ ሆቴል ፊት ለፊት፣ አዲስ አበባ።',
        cal_month: "ጥር 2019 (JAN 2027)",
        cal_mo: "ሰኞ",
        cal_tu: "ማክ",
        cal_we: "ረቡ",
        cal_th: "ሐሙ",
        cal_fr: "አርብ",
        cal_sa: "ቅዳ",
        cal_su: "እሁ",
        days: "ቀናት",
        hours: "ሰዓታት",
        minutes: "ደቂቃዎች",
        seconds: "ሴኮንዶች",
        program_title: "የቤተክርስቲያን መርሃ ግብራችን",
        p1_title: "የሙሽሪት አቀባበል",
        p1_time: "7:00 ቀን (1:00 PM)",
        p1_desc: "ሙሽሪትን እና እንግዶችን በደስታ መቀበል",
        p2_title: "ዝማሬ እና ስብከት",
        p2_desc: "የምስጋና ዝማሬ፣ ጸሎት እና የእግዚአብሔር ቃል",
        p3_title: "የቃል ኪዳን እና ዝማሬ",
        p3_desc: "በዝማሬ እና በምስጋና የቃል ኪዳን ሥነ-ሥርዓት",
        p4_title: "የፎቶ ፕሮግራም",
        p4_desc: "ከቤተሰቦች እና ከወዳጆች ጋር የትዝታ ፎቶ",
        program_venue_title: "የበዓሉ ቦታ",
        program_venue_desc: 'የሰርግ ሥነ-ሥርዓታችን የሚከበረው በ፡<br><strong>ኢንተርናሽናል ኢቫንጄሊካል ቤተክርስቲያን (IEC)</strong><br>ሳርቤት ከኪንግስ ሆቴል ፊት ለፊት፣ አዲስ አበባ።',
        program_route_btn: "አቅጣጫ ይመልከቱ",
        journey_sub_title: "የዕለቱ የጉዞ መርሃ ግብር",
        journey_schedule_label: "ጥር 1, 2019 (JAN 9, 2027)  የመርሃ ግብር ሰሌዳ",
        j1_title: "የሙሽሪት ዝግጅት",
        j1_time: "3:00 ጠዋት (9:00 AM)",
        j1_desc: "የሙሽራው እና የሙሽሪት ዝግጅት እና መነሻ",
        j2_title: "የሙሽራው ዝግጅት",
        j2_time: "3:00 ጠዋት (9:00 AM)",
        j2_desc: "የሙሽራው እና የሙሽሪት ዝግጅት እና መነሻ",
        bride_loc_btn: "የሙሽሪት ቦታ",
        groom_loc_btn: "የሙሽራው ቦታ",
        j3_title: "የሰርግ ጉዞ",
        j3_time: "6:00 ቀን (12:00 PM)",
        j3_desc: "ደማቅ የሰርግ ጉዞ",
        j4_title: "የሰርግ ሥነ-ሥርዓት",
        j4_time: "7:00 ቀን (1:00 PM)",
        j4_desc: "በኢንተርናሽናል ኢቫንጄሊካል ቤተክርስቲያን (IEC)",
        j5_title: "ደስታ እና ምስጋና",
        j5_time: "ከሥነ-ሥርዓቱ በኋላ",
        j5_desc: "ከቤተሰቦቻችን እና ከወዳጆቻችን ጋር የምንካፈለው ደስታ",
        venue_title: "የበዓሉ ቦታ",
        venue_name: "ኢንተርናሽናል ኢቫንጄሊካል ቤተክርስቲያን (IEC)",
        venue_address: "ሳርቤት ከኪንግስ ሆቴል ፊት ለፊት፣ አዲስ አበባ።",
        gifts_title: "ስጦታ እና ፍቅር",
        gifts_desc: "በበዓላችን ላይ መገኘትዎ ከሁሉ የላቀ ስጦታ ነው። ስጦታ ለመስጠት እና ፍቅርዎን ለመግለጽ ከዚህ በታች መለገስ ይችላሉ፡",
        gifts_account_label: "የአካውንት ስም",
        gifts_bank_label: "የኢትዮጵያ ንግድ ባንክ (CBE)",
        gifts_copy_btn: "የአካውንት ቁጥር ቅዳ",
        gifts_copied: "ተቀድቷል!",
        gallery_title: "ትዝታዎቻችን",
        gallery_subtitle: "የጋራ ጉዟችን ጥቂት ትዝታዎች",
        rsvp_title: "እባክዎን ማረጋገጫ ይስጡን",
        rsvp_subtitle: "እባክዎን እስከ ታኅሣሥ 22, 2019 (Dec 31, 2026) ያረጋግጡ",
        label_fullname: "ሙሉ ስም",
        label_email: "ኢሜይል አድራሻ",
        radio_accepts: "በደስታ እገኛለሁ",
        radio_declines: "በምክንያት አልገኝም",
        option_1guest: "1 እንግዳ",
        option_2guests: "2 እንግዶች (ከፍተኛ)",
        label_guests: "የእንግዶች ብዛት",
        label_wishes: "ምኞት / ልዩ አስተያየት",
        rsvp_submit: "መልስ ላክ",
        rsvp_success_title: "እናመሰግናለን!",
        rsvp_success_attending: "በጣም ደስ ብሎናል፣ {name}! በጥር 1 ቀን (Jan 9) አብረውን ስለሚሆኑ በደስታ እንጠብቃችኋለን።",
        rsvp_success_declining: "ስላልተገኙ እናዝናለን፣ {name}። ስላሳወቁን እናመሰግናለን።",
        thankyou_title: "የምስጋና ካርድ",
        thankyou_subtitle: "የምስጋናችን መግለጫ — ያውርዱ ወይም ያጋሩ",
        thankyou_btn: "የምስጋና ካርድ አውርድ",
        closing_love: "በፍቅር እና በአክብሮት፣",
        closing_address: "ሳርቤት፣ አዲስ አበባ · ኢትዮጵያ",
        wax_title: "ለመክፈት ይጫኑ"
    }
};

let currentLang = localStorage.getItem('wedding_invitation_lang') || 'en';

function setLanguage(lang) {
    if (!i18nData[lang]) return;
    currentLang = lang;
    localStorage.setItem('wedding_invitation_lang', lang);

    if (lang === 'am') {
        document.body.classList.add('lang-am');
        document.documentElement.lang = 'am';
    } else {
        document.body.classList.remove('lang-am');
        document.documentElement.lang = 'en';
    }

    document.querySelectorAll('.lang-btn').forEach(btn => {
        if (btn.getAttribute('data-lang') === lang) {
            btn.classList.add('active');
        } else {
            btn.classList.remove('active');
        }
    });

    document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.getAttribute('data-i18n');
        if (i18nData[lang][key]) {
            el.innerHTML = i18nData[lang][key];
        }
    });

    const waxSealEl = document.getElementById('wax-seal');
    if (waxSealEl && i18nData[lang].wax_title) {
        waxSealEl.setAttribute('title', i18nData[lang].wax_title);
    }
}

document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('.lang-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const lang = btn.getAttribute('data-lang');
            setLanguage(lang);
        });
    });
    setLanguage(currentLang);
});
if (document.readyState === 'interactive' || document.readyState === 'complete') {
    setLanguage(currentLang);
}