// =============================================================================
// 🎯 Invitación Web Premium — script.js (versión limpia)
// Secciones:
// 1) Utilidades
// 2) Controladores UI (Audio, Modal, Countdown, Clipboard, Share, Disclosure)
// 3) Dominio (Sistema)
// 4) Bootstrap (DOMContentLoaded) — wiring
// =============================================================================


/* ================================
   1) Utilidades
================================ */

/** Query corto */
function $(sel){ return document.querySelector(sel); }

/** Scroll suave */
function smoothScrollTo(hash){
  const el = document.querySelector(hash);
  if (el) el.scrollIntoView({ behavior: 'smooth' });
}

/** Parse ISO seguro -> Date */
function parseISO(iso){
  try{ const d = new Date(iso); return isNaN(d.getTime()) ? null : d; } catch { return null; }
}

/** WhatsApp URL */
function buildWhatsAppURL(phone, text){
  const num = String(phone||'').trim();
  if(!/^\d{7,15}$/.test(num)) throw new Error('Número WhatsApp inválido');
  return `https://wa.me/${num}?text=${encodeURIComponent(text)}`;
}

/** Mostrar/ocultar via hidden */
function setHidden(el, show){ if(el) el.hidden = !show; }

/** .ics contenido */
function buildICS({ title, start, durationMin, location = '', description = '' }){
  const pad = (n)=>String(n).padStart(2,'0');
  const toICSDate = (d)=>(
    d.getUTCFullYear() +
    pad(d.getUTCMonth()+1) +
    pad(d.getUTCDate()) + 'T' +
    pad(d.getUTCHours()) +
    pad(d.getUTCMinutes()) +
    pad(d.getUTCSeconds()) + 'Z'
  );
  const dtStart = toICSDate(start);
  const dtEnd   = toICSDate(new Date(start.getTime()+durationMin*60000));
  return [
    'BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Invitacion Premium//ES',
    'BEGIN:VEVENT',
    `UID:${(crypto&&crypto.randomUUID)?crypto.randomUUID():Date.now()}@invitacion`,
    `DTSTAMP:${toICSDate(new Date())}`,
    `DTSTART:${dtStart}`,
    `DTEND:${dtEnd}`,
    `SUMMARY:${title}`,
    `LOCATION:${location}`,
    `DESCRIPTION:${description.replace(/\n/g,'\\n')}`,
    'END:VEVENT','END:VCALENDAR'
  ].join('\r\n');
}

/** Descargar archivo generado */
function downloadFile(filename, content, mime='text/calendar'){
  const blob = content instanceof Blob ? content : new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; a.click();
  setTimeout(()=>URL.revokeObjectURL(url), 1000);
}

/** Deep link Google Calendar */
function buildGoogleCalURL({ title, start, durationMin, location='', details='' }){
  const fmt = (d)=>{ const z = new Date(d.getTime()-d.getTimezoneOffset()*60000); return z.toISOString().replace(/[-:]/g,'').split('.')[0]+'Z'; };
  const end = new Date(start.getTime()+durationMin*60000);
  const params = new URLSearchParams({
    action:'TEMPLATE', text:title, dates:`${fmt(start)}/${fmt(end)}`, details, location
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}


/* ================================
   2) Controladores de UI
================================ */

/** Audio */
class AudioController{
  constructor(audio, btn){ this.audio=audio; this.btn=btn; }
  mostrar(){ setHidden(this.btn, true); }
  async play(){ try{ await this.audio.play(); this._icon('play'); }catch{ this._icon('pause'); } }
  pause(){ this.audio.pause(); this._icon('pause'); }
  toggle(){ this.audio.paused ? this.play() : this.pause(); }
  _icon(state){
    if(!this.btn) return;
    this.btn.innerHTML = state==='play' ? '<i class="ri-music-2-line"></i>' : '<i class="ri-volume-mute-line"></i>';
  }
}

/** Modal */
class ModalManager{
  constructor(modal, closeBtn){ this.modal=modal; this.closeBtn=closeBtn; }
  abrir(){ this.modal?.setAttribute('aria-hidden','false'); }
  cerrar(){ this.modal?.setAttribute('aria-hidden','true'); }
  bind(){
    this.closeBtn?.addEventListener('click',()=>this.cerrar());
    window.addEventListener('click',(e)=>{ if(e.target===this.modal) this.cerrar(); });
    window.addEventListener('keydown',(e)=>{ if(e.key==='Escape') this.cerrar(); });
  }
}

/** Countdown */
class Countdown{
  constructor(targetDate, els){ this.target=targetDate; this.els=els; this._timer=null; }
  iniciar(){ if(!this.target||isNaN(this.target)) return; this._tick(); this._timer=setInterval(()=>this._tick(),1000); }
  detener(){ if(this._timer) clearInterval(this._timer); }
  _tick(){
    const now = Date.now(); const delta = this.target.getTime()-now;
    const clamp=(v)=>v<0?0:v;
    const d = clamp(Math.floor(delta/(1000*60*60*24)));
    const h = clamp(Math.floor((delta%(1000*60*60*24))/(1000*60*60)));
    const m = clamp(Math.floor((delta%(1000*60*60))/(1000*60)));
    const s = clamp(Math.floor((delta%(1000*60))/1000));
    if(this.els.dias)     this.els.dias.textContent     = String(d).padStart(2,'0');
    if(this.els.horas)    this.els.horas.textContent    = String(h).padStart(2,'0');
    if(this.els.minutos)  this.els.minutos.textContent  = String(m).padStart(2,'0');
    if(this.els.segundos) this.els.segundos.textContent = String(s).padStart(2,'0');
    if(delta<=0) this.detener();
  }
}

/** Portapapeles */
class Clipboard{
  static async copy(text, feedbackEl, ms=1400){
    await navigator.clipboard.writeText(text);
    if(!feedbackEl) return;
    const prev = feedbackEl.textContent;
    feedbackEl.textContent='¡Copiado! ✅';
    setTimeout(()=>feedbackEl.textContent=prev, ms);
  }
}

/** Web Share + fallback */
class Share{
  static async send(data){
    if(navigator.share){ try{ await navigator.share(data); }catch{} return; }
    await navigator.clipboard.writeText(data.url || location.href);
    alert('Enlace copiado al portapapeles');
  }
}

/** Disclosure (acordeón simple y accesible) */
class Disclosure{
  constructor(btn, panel){ this.btn=btn; this.panel=panel; }
  open(){ this.panel.hidden=false; this.btn.setAttribute('aria-expanded','true'); }
  close(){ this.panel.hidden=true;  this.btn.setAttribute('aria-expanded','false'); }
  toggle(){ this.panel.hidden ? this.open() : this.close(); }
  bind(){ this.btn.addEventListener('click',()=>this.toggle()); }
}


/** Lightbox (visor de imágenes accesible) */
class Lightbox{
  /**
   * @param {{box:HTMLElement,img:HTMLImageElement,cap:HTMLElement,btnClose:HTMLElement}} refs
   */
  constructor(refs){
    this.box = refs.box; this.img = refs.img; this.cap = refs.cap; this.btnClose = refs.btnClose;
    this._onKey = (e)=>{ if(e.key==='Escape') this.close(); };
    this._onBack = (e)=>{ if(e.target===this.box) this.close(); };
  }

  /** Carga la primera URL válida: data-full -> currentSrc -> src */
  async _loadCandidate(imgEl){
    const candidates = [imgEl.dataset.full, imgEl.currentSrc, imgEl.src].filter(Boolean);
    for (const url of candidates){
      try{
        await new Promise((res, rej)=>{
          const test = new Image();
          test.onload = ()=>res();
          test.onerror = ()=>rej();
          test.src = url;
        });
        return url; // primera que cargó OK
      }catch{/* intenta la siguiente */}
    }
    return null;
  }

  async open(imgEl){
    if(!this.box || !this.img) return;

    const url = await this._loadCandidate(imgEl);
    this.img.src = url || 'imagenes/placeholder.jpg';
    this.img.alt = imgEl.alt || '';

    const txt = imgEl.closest('figure')?.querySelector('figcaption')?.textContent || imgEl.alt || '';
    if(this.cap) this.cap.textContent = txt;

    setHidden(this.box, true);                 // mostrar
    document.body.style.overflow = 'hidden';   // bloquear scroll fondo
    document.addEventListener('keydown', this._onKey);
    this.box.addEventListener('click', this._onBack);
  }

  close(){
    if(!this.box || !this.img) return;
    setHidden(this.box, false);                // ocultar
    this.img.src = '';                         // liberar memoria en móvil
    document.body.style.overflow = '';
    document.removeEventListener('keydown', this._onKey);
    this.box.removeEventListener('click', this._onBack);
  }

  /** Vincula miniaturas que abren el visor */
  bind(selector){
    if(!this.box) return;
    this.btnClose?.addEventListener('click', ()=>this.close());
    document.querySelectorAll(selector).forEach(img=>{
      img.style.cursor = 'zoom-in';
      img.setAttribute('tabindex','0');
      img.addEventListener('click', ()=>this.open(img));
      img.addEventListener('keydown', (e)=>{ if(e.key==='Enter'||e.key===' ') { e.preventDefault(); this.open(img);} });
    });
  }
}



/* ================================
   3) Dominio — Sistema
================================ */
class Sistema{
  constructor(cfg, doc){
    this.cfg = cfg||{}; this.doc = doc; this.abierto=false;
    // ACA SE VALIDA: campos obligatorios
    for(const k of ['titulo','fechaTexto','whatsappHost']) if(!this.cfg[k]) throw new Error(`Falta config: ${k}`);
  }
  abrir(){ this.abierto=true; this.doc.body.classList.add('abierto'); }
  render(){
    const q=(s)=>this.doc.querySelector(s);
    const h1=q('#tituloEvento'); if(h1&&h1.firstChild) h1.firstChild.nodeValue = `${this.cfg.titulo} `;
    const subt=q('#subtituloEvento'); if(subt) subt.textContent = this.cfg.subtitulo||'';
    const fecha=q('#fechaEventoText'); if(fecha) fecha.textContent = this.cfg.fechaTexto||'';
    const lugar=q('#lugarNombre'); if(lugar) lugar.textContent = this.cfg.lugarNombre||'';
    const ciudad=q('#lugarCiudad'); if(ciudad) ciudad.textContent = this.cfg.lugarCiudad||'';
    const maps1=q('#btnMaps'); if(maps1) maps1.href=this.cfg.mapsURL||'#';
    const maps2=q('#btnMapsHero'); if(maps2) maps2.href=this.cfg.mapsURL||'#';
    const cuenta=q('#ctaCuenta'); if(cuenta) cuenta.firstChild.nodeValue=`${this.cfg.cuentaTexto} — `;
    const nro=q('#numeroCuenta'); if(nro) nro.textContent=this.cfg.numeroCuenta||'';
    const firma=q('#firmaHost'); if(firma) firma.textContent=this.cfg.firmaHost||'';
    const anio=q('#anioActual'); if(anio) anio.textContent=String(new Date().getFullYear());
  }
  buildMensajeRSVP(nombre, asiste, extra=''){
    const who=String(nombre||'').trim(); if(!who) throw new Error('Nombre requerido');
    let base=`Hola! Soy ${who} y ` + (asiste==='sí' ? 'confirmo mi asistencia 🎉✨' : 'no voy a poder asistir 😢');
    if(extra && extra.trim().length) base += `\n\nMensaje: ${extra.trim()}`;
    return base;
  }
  buildURLWhatsApp(text){ return buildWhatsAppURL(this.cfg.whatsappHost, text); }
}


/* ================================
   4) Bootstrap / Wiring
================================ */
document.addEventListener('DOMContentLoaded', () => {
  // ACA SE CAMBIA: datos del evento
  const CONFIG = {
    titulo: 'Nombre del Evento',
    subtitulo: 'Celebración especial',
    fechaTexto: 'Viernes 15 de agosto — 21:00',
    fechaISO: '2030-08-15T21:00:00-03:00',
    lugarNombre: 'Salón Ejemplo',
    lugarCiudad: 'Ciudad, País',
    mapsURL: 'https://maps.app.goo.gl/xxxx',
    cuentaTexto: 'Banco Ejemplo — 000000-0',
    numeroCuenta: '000000-0',
    whatsappHost: '59800000000', // sin '+'
    firmaHost: 'Anfitrión/a'
  };

  // AOS
  if (window.AOS) AOS.init({ duration: 650, once: true, easing: 'ease-out-cubic' });

  // Refs
  const sobre = $('#sobre');
  const app   = $('#app');
  const btnAbrirSobre = $('#btnAbrirSobre');

  const btnMusica    = $('#btnMusica');
  const btnCompartir = $('#btnCompartir');
  const btnTop       = $('#btnTop');
  const btnRSVP      = $('#btnRSVP');

  const btnCopiarCuenta = $('#btnCopiarCuenta');
  const btnCalendar     = $('#btnCalendar');
  const gCalLink        = $('#gCalLink');

  const btnDress   = $('#btnDress');
  const panelDress = $('#panelDress');

  const audioEl        = /** @type {HTMLAudioElement} */ ($('#pista'));
  const modalEl        = $('#modalConfirmacion');
  const cerrarModalBtn = $('#cerrarModal');
  const abrirModalBtn  = $('#abrirModal');
  const formRSVP       = $('#formAsistencia');

  // Controladores
  const audioCtrl = new AudioController(audioEl, btnMusica);
  const modal     = new ModalManager(modalEl, cerrarModalBtn);

  // Dominio + render
  const sistema = new Sistema(CONFIG, document);
  sistema.render();

  // ACA SE CAMBIA: variante de CTA (confirmar|guarda|ahora)
  const CTA_VARIANTS = { confirmar:'Confirmar asistencia', guarda:'Guardá tu lugar', ahora:'Confirmá ahora' };
  const ctaSpan = $('#ctaLabel');
  const ctaMode = (btnRSVP?.getAttribute('data-cta') || 'confirmar');
  if (ctaSpan && CTA_VARIANTS[ctaMode]) ctaSpan.textContent = CTA_VARIANTS[ctaMode];

  // Contador
  const targetDate = parseISO(CONFIG.fechaISO);
  new Countdown(targetDate, {
    dias: $('#dias'), horas: $('#horas'), minutos: $('#minutos'), segundos: $('#segundos')
  }).iniciar();

  // Abrir experiencia
  const abrir = async () => {
    sistema.abrir();
    setHidden(app, true);           // muestra <main>
    audioCtrl.mostrar();            // muestra FAB música
    await audioCtrl.play();
    if (window.AOS && AOS.refreshHard) AOS.refreshHard();
    setHidden(btnCompartir, true);  // muestra FAB compartir
    setHidden(btnTop, true);        // muestra FAB top
  };
  sobre?.addEventListener('click', abrir);
  btnAbrirSobre?.addEventListener('click', abrir);
  $('#sobreContainer')?.addEventListener('keydown', (e)=>{ if(e.key==='Enter') abrir(); });

  // Música
  btnMusica?.addEventListener('click', ()=>audioCtrl.toggle());

  // Scroll a info
  btnRSVP?.addEventListener('click', ()=>{
    const hash = btnRSVP.getAttribute('data-goto') || '#info';
    smoothScrollTo(hash);
  });

  // Copiar cuenta
  btnCopiarCuenta?.addEventListener('click', ()=>{
    Clipboard.copy(CONFIG.numeroCuenta||'', $('#ctaCuenta')).catch(()=>{});
  });

  // Modal
  modal.bind();
  abrirModalBtn?.addEventListener('click', ()=>modal.abrir());

  // Form → WhatsApp
  formRSVP?.addEventListener('submit', (e)=>{
    e.preventDefault();
    const fd = new FormData(formRSVP);
    const asiste = /** @type {"sí"|"no"} */ (fd.get('asiste'));
    const nombre = String(fd.get('nombre')||'').trim();
    const extra  = String(fd.get('extra')||'').trim();
    try{
      const msg = sistema.buildMensajeRSVP(nombre, asiste, extra);
      const url = sistema.buildURLWhatsApp(msg);
      window.open(url,'_blank','noopener');
      modal.cerrar();
      formRSVP.reset();
    }catch{}
  });

  // Compartir
  btnCompartir?.addEventListener('click', ()=>{
    Share.send({ title: CONFIG.titulo, text: `${CONFIG.titulo} — ${CONFIG.subtitulo||''}`, url: location.href });
  });

  // Calendario (.ics + Google)
  const calMeta = {
    title: CONFIG.titulo,
    start: targetDate || new Date(),
    durationMin: 240,
    location: `${CONFIG.lugarNombre}, ${CONFIG.lugarCiudad}`,
    description: `${CONFIG.titulo} — ${CONFIG.subtitulo||''}`
  };
  btnCalendar?.addEventListener('click', ()=>{
    downloadFile('evento.ics', buildICS(calMeta));
    if (gCalLink){
      gCalLink.href = buildGoogleCalURL({ ...calMeta, details: calMeta.description });
      gCalLink.hidden = false;
    }
  });

  // Dress code (disclosure)
  if (btnDress && panelDress){ new Disclosure(btnDress, panelDress).bind(); }

  // Lightbox: Dress code + Galería
  const lightbox = new Lightbox({
    box:      $('#lightbox'),
    img:      $('#lbImg'),
    cap:      $('#lbCap'),
    btnClose: $('#lbClose')
  });
  lightbox.bind('.examples-grid img, .galeria img');

  // Volver arriba
  btnTop?.addEventListener('click', ()=>window.scrollTo({ top:0, behavior:'smooth' }));

  // Parallax fallback (si no hay scroll-timeline)
  const halo = document.querySelector('.hero-deco .halo');
  if (halo && !(CSS&&CSS.supports&&CSS.supports('animation-timeline: scroll()'))){
    const onScroll=()=>{
      const hero=document.querySelector('.hero'); if(!hero) return;
      const r=hero.getBoundingClientRect(); const vh=innerHeight||800;
      const prog=Math.min(1,Math.max(0,(vh-r.top)/(vh+r.height)));
      halo.style.transform=`translateY(${32*prog}px) scale(${1+0.06*prog})`;
      halo.style.opacity=String(0.9-0.15*prog);
    };
    onScroll(); addEventListener('scroll', onScroll, { passive:true });
  }
});

