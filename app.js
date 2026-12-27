// =====================================================================
    //  CONFIGURACIÓN DEL BACKEND APPS SCRIPT (SIN COOKIES NI MULTICUENTA)
    // =====================================================================
    const URL_APPS_SCRIPT = 'https://script.google.com/macros/s/AKfycbx8NVe-bAFKzaToR2vhb-EKCaC8g82Es1FBLBtjtgSpkbmU2LdlZRZbURAVmzGGbEdmGg/exec';
    const CLAVE_CACHE_CFG = 'lcdp_cfg_publica_v4';

    let CONFIG_INICIAL = {
      vistaInicial: 'inicio',
      logoUrl: '',
      origen: { lat: 4.7336, lng: -74.0289 },
      direccionOrigen: 'Cra. 7B Bis #155a-56',
      ciudad: 'Bogotá, Colombia',
      tarifaDefecto: 12000,
      minimoBogota: 50000,
      webUrl: '',
      tieneCatalogo: true,
      tieneCatalogoInteractivo: true,
      whatsappNum: '',
      lineaForzada: '',
      lineasWhatsapp: {},
      sedes: []
    };

    const $ = function (id) { return document.getElementById(id); };

    function llamarAppsScript(accion, paramsExtra) {
      const url = new URL(URL_APPS_SCRIPT);
      url.searchParams.set('accion', accion);
      if (paramsExtra) {
        Object.keys(paramsExtra).forEach(function (k) {
          const val = paramsExtra[k];
          if (val !== undefined && val !== null && val !== '') {
            url.searchParams.set(k, String(val));
          }
        });
      }
      return fetch(url.toString(), {
        method: 'GET',
        mode: 'cors',
        credentials: 'omit',
        redirect: 'follow',
        cache: 'no-store'
      }).then(function (resp) {
        if (!resp.ok) throw new Error('Error HTTP ' + resp.status);
        return resp.json();
      });
    }

    function formatearKg(n) {
  // Sin redondear a 1 decimal: 0,5 -> "0,5"; 0,25 -> "0,25"; 7,5 -> "7,5"; 8 -> "8"
  return String(Math.round((Number(n) || 0) * 1000) / 1000).replace('.', ',');
}

    function escHtml(str) {
      return String(str == null ? '' : str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }

    function escColor(hex) {
      const c = String(hex || '').trim();
      return /^#[0-9a-f]{3,8}$/i.test(c) ? c : '#007AFF';
    }

    function escUrl(url) {
      const u = String(url || '').trim();
      return /^https?:\/\//i.test(u) ? u : '';
    }

    function formatearPesos(n) {
      return String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    }

        // Espera a que el elemento deje de moverse/crecer (animación o datos que llegan)
    // y solo entonces ejecuta la acción. Si llega otra petición, la anterior se cancela.
    let _tokenAutoScroll = 0;
    function esperarLayoutEstable(elemento, accion) {
      if (!elemento) return;
      const token = ++_tokenAutoScroll;
      const inicio = Date.now();
      let ultima = '', estables = 0;
      function medir() {
        if (token !== _tokenAutoScroll) return;
        const r = elemento.getBoundingClientRect();
        const firma = Math.round(r.top + window.scrollY) + '|' + Math.round(r.height);
        estables = (firma === ultima) ? estables + 1 : 0;
        ultima = firma;
        if (estables >= 5 || Date.now() - inicio > 2500) { accion(); return; }
        requestAnimationFrame(medir);
      }
      requestAnimationFrame(medir);
    }
    // Si la persona mueve la pantalla con el dedo, se cancela cualquier autoscroll pendiente
    ['wheel', 'touchmove', 'keydown'].forEach(function (ev) {
      window.addEventListener(ev, function () { _tokenAutoScroll++; }, { passive: true });
    });

    function autoScrollAlDesplegar(elemento) {
      esperarLayoutEstable(elemento, function () {
        elemento.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
      });
    }

    // Cuadra la vista del catálogo (switch + pie) en pantalla
    function cuadrarVistaCatalogo() {
      const switchCat = $('switchModoCatalogo');
      const pieCat = $('accionesPie');
      if (!switchCat) return;
      esperarLayoutEstable(pieCat || switchCat, function () {
        const rectSwitch = switchCat.getBoundingClientRect();
        let destinoY = window.scrollY + rectSwitch.top - 12;
        if (pieCat) {
          const rectPie = pieCat.getBoundingClientRect();
          const altoBloque = rectPie.bottom - rectSwitch.top;
          if (altoBloque <= window.innerHeight - 16) {
            destinoY = window.scrollY + rectSwitch.top - Math.max(10, (window.innerHeight - altoBloque) / 2);
          }
        }
        window.scrollTo({ top: Math.max(0, destinoY), behavior: 'smooth' });
      });
    }

    function ocultarLoaderInicial() {
      const loader = $('loaderInicialApple');
      if (loader && !loader.classList.contains('oculto')) {
        loader.classList.add('oculto');
      }
    }

    // Poblar letras A-Z y números 01-99 en ambos armadores (Mapa y Formulario)
    (function () {
      const letras = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
      ['letraVia', 'letraPlaca1', 'letraViaForm', 'letraPlaca1Form'].forEach(function (id) {
        const sel = $(id);
        if (!sel) return;
        letras.forEach(function (l) {
          const opt = document.createElement('option');
          opt.value = l; opt.textContent = l;
          sel.appendChild(opt);
        });
      });
      ['numeroPlaca2', 'numeroPlaca2Form'].forEach(function (id) {
        const placa2 = $(id);
        if (!placa2) return;
        for (let i = 1; i <= 99; i++) {
          const v = String(i).padStart(2, '0');
          const opt = document.createElement('option');
          opt.value = v; opt.textContent = v;
          placa2.appendChild(opt);
        }
      });
    })();

    $('btnTema').addEventListener('click', function () {
      const raiz = document.documentElement;
      raiz.setAttribute('data-tema', raiz.getAttribute('data-tema') === 'oscuro' ? 'claro' : 'oscuro');
    });

    // =====================================================================
    //  BLOQUE 1: MEMORIA, ASIGNACIÓN LÍNEA 1/2 Y RETORNO A WHATSAPP
    // =====================================================================
    const WhatsAppOrigenApp = (function () {
      const CLAVE_STORAGE = 'lcdp_wa_origen';
      let numeroActivo = '';

      function limpiar(v) {
        return String(v || '').replace(/[^\d]/g, '');
      }

      function refrescar() {
        const paramsUrl = new URLSearchParams(window.location.search);
        const lineaParam = String(paramsUrl.get('linea') || paramsUrl.get('line') || paramsUrl.get('l') || CONFIG_INICIAL.lineaForzada || '').trim();
        const paramWa = limpiar(paramsUrl.get('wa') || paramsUrl.get('tel') || '');
        const lineas = CONFIG_INICIAL.lineasWhatsapp || {};

        let enSesion = '';
        try { enSesion = limpiar(sessionStorage.getItem(CLAVE_STORAGE)); } catch (e) {}

        if (lineaParam && lineas[lineaParam] && limpiar(lineas[lineaParam]).length >= 10) {
          numeroActivo = limpiar(lineas[lineaParam]);
        } else if (limpiar(CONFIG_INICIAL.whatsappNum).length >= 10) {
          numeroActivo = limpiar(CONFIG_INICIAL.whatsappNum);
        } else if (paramWa.length >= 10) {
          numeroActivo = paramWa;
        } else {
          numeroActivo = enSesion;
        }

        if (numeroActivo) {
          try { sessionStorage.setItem(CLAVE_STORAGE, numeroActivo); } catch (e) {}
        }
        $('btnIrWhatsapp').href = getUrlBase();
      }

      function getNumero() { return numeroActivo; }
      function getUrlBase() { return numeroActivo ? ('https://wa.me/' + numeroActivo) : '#'; }
      function getUrlConTexto(texto) {
        if (!numeroActivo) return '#';
        const msg = texto || 'Hola, quisiera información para hacer un pedido.';
        return 'https://wa.me/' + numeroActivo + '?text=' + encodeURIComponent(msg);
      }

      refrescar();
      return {
        refrescar: refrescar,
        getNumero: getNumero,
        getUrlBase: getUrlBase,
        getUrlConTexto: getUrlConTexto
      };
    })();

    function aplicarConfiguracionVisual() {
      const logoSeguro = escUrl(CONFIG_INICIAL.logoUrl);
      if (logoSeguro) {
        if ($('logoCabecera')) $('logoCabecera').src = logoSeguro;
        if ($('logoVisorCatalogo')) $('logoVisorCatalogo').src = logoSeguro;
      }

      WhatsAppOrigenApp.refrescar();

      const btnWeb = $('btnIrPaginaWebInicio');
      const contLogo = $('contenedorLogoWeb');
      const webSegura = escUrl(CONFIG_INICIAL.webUrl);
      if (webSegura) {
        btnWeb.href = webSegura;
        btnWeb.style.display = 'flex';
        if (logoSeguro && !contLogo.querySelector('img')) {
          const img = document.createElement('img');
          img.src = logoSeguro;
          img.alt = 'Logo';
          img.onload = function () {
            contLogo.innerHTML = '';
            contLogo.appendChild(img);
          };
        }
      } else {
        btnWeb.style.display = 'none';
      }

      if (window.SedesApp) window.SedesApp.renderizarSedes();
      if (window.BotonesApp) window.BotonesApp.reconstruir();
      if (window.CatalogoApp) window.CatalogoApp.asegurarBotonWaPie();
    }

    // =====================================================================
    //  NAVEGACIÓN ENTRE VISTAS ("inicio" <-> "mapa" <-> "catalogo")
    // =====================================================================
    const NavegacionApp = (function () {
      const card = $('cardPrincipal');
      const vistaInicio = $('vistaInicio');
      const vistaMapa = $('vistaMapa');
      const vistaCatalogo = $('vistaCatalogo');
      const btnIrWa = $('btnIrWhatsapp');
      const btnVolverInicio = $('btnVolverInicio');

      function irA(nombreVista) {
        const esInicio = nombreVista === 'inicio';
        const esMapa = nombreVista === 'mapa';
        const esCatalogo = nombreVista === 'catalogo';

        vistaInicio.classList.toggle('activa', esInicio);
        vistaMapa.classList.toggle('activa', esMapa);
        vistaCatalogo.classList.toggle('activa', esCatalogo);
        card.classList.toggle('modoMapa', esMapa);
        card.classList.toggle('modoCatalogo', esCatalogo);

        btnIrWa.style.display = esInicio ? 'inline-flex' : 'none';
        btnVolverInicio.style.display = esInicio ? 'none' : 'inline-flex';

        if (esCatalogo) {
          cuadrarVistaCatalogo();
        } else {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }

          if (esMapa && window.MapaApp && typeof window.MapaApp.cargarZonasSiHaceFalta === 'function') {
          setTimeout(function () { window.MapaApp.cargarZonasSiHaceFalta(); }, 80);
        }
        if (esCatalogo && window.CatalogoApp && typeof window.CatalogoApp.cargarSiHaceFalta === 'function') {
          window.CatalogoApp.cargarSiHaceFalta();
        }
      }

      $('btnIrCatalogo').addEventListener('click', function () { NavegacionApp.irA('catalogo'); });
      $('btnIrMapa').addEventListener('click', function () { NavegacionApp.irA('mapa'); });
      btnVolverInicio.addEventListener('click', function () { NavegacionApp.irA('inicio'); });

      return { irA: irA };
    })();

    // =====================================================================
    //  DESPLEGABLE "¿DÓNDE LOS ENCUENTRO?" CON ACORDEÓN EXCLUSIVO POR SEDE
    // =====================================================================
    window.SedesApp = (function () {
      const btnToggle = $('btnDondeEncuentro');
      const descBtn = $('descDondeEncuentro');
      const acordeon = $('acordeonMapa');
      const contenedorLista = $('listaSedesContainer');
      let abierto = false;
      let sedeAbiertaIdx = -1;
      let itemsSedes = [];
      let sedesActuales = [];

      function inicializarORefrescarMapaSede(idx) {
        const item = itemsSedes[idx];
        if (!item || !item.divMapa || !item.coords || typeof L === 'undefined') return;
        const srcLogo = escUrl(CONFIG_INICIAL.logoUrl) || ($('logoCabecera') ? escUrl($('logoCabecera').src) : '');

        if (!item.instancia) {
          const m = L.map(item.divMapa, {
            scrollWheelZoom: false,
            dragging: true,
            zoomControl: true,
            minZoom: 11,
            maxZoom: 19
          });

          L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
            maxZoom: 19,
            className: 'teselasAdaptables',
            updateWhenZooming: false,
            attribution: '&copy; OpenStreetMap'
          }).addTo(m);

          const icono = L.divIcon({
            className: 'marcadorSinFondo',
            iconSize: [44, 44],
            iconAnchor: [22, 22],
            html: '<div class="pinLogoMapa">' + (srcLogo ? '<img src="' + escHtml(srcLogo) + '" alt="">' : '📍') + '</div>'
          });

          L.marker([item.coords.lat, item.coords.lng], { icon: icono, interactive: false }).addTo(m);
          m.setView([item.coords.lat, item.coords.lng], 16);
          item.instancia = m;
        } else {
          item.instancia.invalidateSize();
          item.instancia.setView([item.coords.lat, item.coords.lng], 16, { animate: true });
        }
      }

      function seleccionarSede(idx) {
        const nuevoIdx = (sedeAbiertaIdx === idx && sedesActuales.length > 1) ? -1 : idx;
        sedeAbiertaIdx = nuevoIdx;

        itemsSedes.forEach(function (it, i) {
          const activa = i === sedeAbiertaIdx;
          it.tarjeta.classList.toggle('sedeActiva', activa);
          it.btnCabecera.setAttribute('aria-expanded', String(activa));
        });

        if (sedeAbiertaIdx >= 0) {
          setTimeout(function () { inicializarORefrescarMapaSede(sedeAbiertaIdx); }, 260);
          autoScrollAlDesplegar(itemsSedes[sedeAbiertaIdx].tarjeta, 380);
        }
      }

      function renderizarSedes() {
        contenedorLista.innerHTML = '';
        itemsSedes = [];
        sedeAbiertaIdx = -1;

        sedesActuales = (Array.isArray(CONFIG_INICIAL.sedes) && CONFIG_INICIAL.sedes.length > 0)
          ? CONFIG_INICIAL.sedes
          : [{
              nombre: 'Punto de atención',
              direccion: CONFIG_INICIAL.direccionOrigen || 'Cra. 7B Bis #155a-56',
              ciudad: CONFIG_INICIAL.ciudad || 'Bogotá, Colombia',
              coords: CONFIG_INICIAL.origen || { lat: 4.7336, lng: -74.0289 },
              busquedaMapa: (CONFIG_INICIAL.direccionOrigen || 'Cra. 7B Bis #155a-56') + ', ' + (CONFIG_INICIAL.ciudad || 'Bogotá, Colombia')
            }];

        descBtn.textContent = sedesActuales.length > 1
          ? ('Selecciona una de nuestras ' + sedesActuales.length + ' sedes')
          : 'Ver ubicación exacta en el mapa';

        sedesActuales.forEach(function (sede, idx) {
          const tarjeta = document.createElement('div');
          tarjeta.className = 'panelUbicacionLocal';

          const consultaReal = sede.busquedaMapa || (sede.direccion + (sede.ciudad ? ', ' + sede.ciudad : ''));
          const urlGoogleMaps = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(consultaReal);
          const urlWaze = 'https://waze.com/ul?q=' + encodeURIComponent(consultaReal) + '&navigate=yes';

          const btnCabecera = document.createElement('button');
          btnCabecera.type = 'button';
          btnCabecera.className = 'btnCabeceraSede';
          btnCabecera.setAttribute('aria-expanded', 'false');
          btnCabecera.innerHTML =
            '<svg class="pinSede" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s7-6.1 7-11.5a7 7 0 0 0-14 0C5 14.9 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>' +
            '<div class="direccionLocalTexto">' +
              '<span class="nombreSedePrincipal">' + escHtml(sede.nombre || ('Sede ' + (idx + 1))) + '</span>' +
              '<span class="direccionSedeAzul">' + escHtml(sede.direccion) + '</span>' +
              (sede.ciudad ? '<span class="ciudadSede">' + escHtml(sede.ciudad) + '</span>' : '') +
            '</div>' +
            '<svg class="chevSede" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>';

          btnCabecera.addEventListener('click', function () { seleccionarSede(idx); });
          tarjeta.appendChild(btnCabecera);

          const detalleWrap = document.createElement('div');
          detalleWrap.className = 'detalleSedeAcordeon';

          const detalleClip = document.createElement('div');
          detalleClip.className = 'detalleSedeClip';

          let divMapa = null;
          if (sede.coords && isFinite(sede.coords.lat) && isFinite(sede.coords.lng)) {
            divMapa = document.createElement('div');
            divMapa.className = 'miniMapaLocal';
            divMapa.id = 'miniMapaSede_' + idx;
            detalleClip.appendChild(divMapa);
          }

          const botonesNav = document.createElement('div');
          botonesNav.className = 'botonesNavegacionApp';
          botonesNav.innerHTML =
            '<a href="' + urlGoogleMaps + '" target="_blank" rel="noopener noreferrer" class="btnNavExterna btnGoogleMaps">' +
              '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="3 11 22 2 13 21 11 13 3 11"/></svg>' +
              '<span>Google Maps</span>' +
            '</a>' +
            '<a href="' + urlWaze + '" target="_blank" rel="noopener noreferrer" class="btnNavExterna btnWaze">' +
              '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><circle cx="9" cy="10" r="1" fill="currentColor"/><circle cx="15" cy="10" r="1" fill="currentColor"/></svg>' +
              '<span>Waze</span>' +
            '</a>';
          detalleClip.appendChild(botonesNav);

          detalleWrap.appendChild(detalleClip);
          tarjeta.appendChild(detalleWrap);
          contenedorLista.appendChild(tarjeta);

          itemsSedes.push({
            tarjeta: tarjeta,
            btnCabecera: btnCabecera,
            divMapa: divMapa,
            coords: sede.coords,
            instancia: null
          });
        });

        if (abierto && sedesActuales.length === 1) {
          seleccionarSede(0);
        }
      }

      function setAbierto(estado) {
        abierto = !!estado;
        btnToggle.classList.toggle('abierta', abierto);
        btnToggle.setAttribute('aria-expanded', String(abierto));
        acordeon.classList.toggle('abierto', abierto);

        if (abierto) {
          if (sedesActuales.length === 1 && sedeAbiertaIdx !== 0) {
            seleccionarSede(0);
          } else {
            if (sedeAbiertaIdx >= 0) {
              setTimeout(function () { inicializarORefrescarMapaSede(sedeAbiertaIdx); }, 260);
            }
            autoScrollAlDesplegar(acordeon, 380);
          }
        }
      }

      btnToggle.addEventListener('click', function () { setAbierto(!abierto); });
      renderizarSedes();
      return { renderizarSedes: renderizarSedes };
    })();

    // =====================================================================
    //  MODAL / CARTEL DE VALIDACIÓN ESTILO APPLE
    // =====================================================================
    const AlertaApp = (function () {
      const overlay = $('overlayAlerta');
      const iconoEl = $('iconoAlerta');
      const tituloEl = $('tituloAlerta');
      const textoEl = $('textoAlerta');
      const btnCerrar = $('btnCerrarAlerta');

      const SVG_CHECK =
        '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">' +
        '<path d="M20 6L9 17l-5-5"/></svg>';

      const SVG_WARN =
        '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">' +
        '<path d="M12 8v5"/><circle cx="12" cy="16.5" r="1" fill="currentColor" stroke="none"/></svg>';

      function mostrar(esOk, titulo, mensaje) {
        iconoEl.className = 'iconoAlerta ' + (esOk ? 'ok' : 'fuera');
        iconoEl.innerHTML = esOk ? SVG_CHECK : SVG_WARN;
        tituloEl.textContent = titulo;
        textoEl.textContent = mensaje;
        overlay.classList.add('abierto');
        btnCerrar.focus();
      }

      function cerrar() { overlay.classList.remove('abierto'); }

      btnCerrar.addEventListener('click', function () { AlertaApp.cerrar(); });
      overlay.addEventListener('click', function (e) { if (e.target === overlay) AlertaApp.cerrar(); });
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && overlay.classList.contains('abierto')) AlertaApp.cerrar();
      });

      return { mostrar: mostrar, cerrar: cerrar };
    })();

    // =====================================================================
    //  BOTONES CATÁLOGO, PÁGINA WEB Y WHATSAPP DINÁMICO EN VISTA MAPA
    // =====================================================================
    window.BotonesApp = (function () {
      const cont = $('botonesExternos');
      let btnWaEl = null;
      let ultimoTextoWa = '';

      function asignarTextoWa(texto) {
        ultimoTextoWa = texto || '';
        if (!btnWaEl) return;
        btnWaEl.dataset.textoWa = ultimoTextoWa;
        btnWaEl.href = WhatsAppOrigenApp.getUrlConTexto(ultimoTextoWa);
      }

      function reconstruir() {
        cont.innerHTML = '';
        btnWaEl = null;

        if (CONFIG_INICIAL.tieneCatalogo || CONFIG_INICIAL.tieneCatalogoInteractivo) {
          const btnCat = document.createElement('button');
          btnCat.type = 'button';
          btnCat.className = 'btnEnlace btnCatalogo';
          btnCat.innerHTML = '<svg class="ic"><use href="#i-book"/></svg><span>Ver catálogo</span>';
          btnCat.addEventListener('click', function () { NavegacionApp.irA('catalogo'); });
          cont.appendChild(btnCat);
        }

        const webSegura = escUrl(CONFIG_INICIAL.webUrl);
        if (webSegura) {
          const aWeb = document.createElement('a');
          aWeb.href = webSegura;
          aWeb.target = '_blank';
          aWeb.rel = 'noopener noreferrer';
          aWeb.className = 'btnEnlace btnWeb';
          aWeb.innerHTML = '<svg class="ic"><use href="#i-globe"/></svg><span>Visitar página web</span>';
          cont.appendChild(aWeb);
        }

        if (WhatsAppOrigenApp.getNumero()) {
          btnWaEl = document.createElement('a');
          btnWaEl.target = '_blank';
          btnWaEl.rel = 'noopener noreferrer';
          btnWaEl.className = 'btnEnlace btnWa';
          btnWaEl.innerHTML =
            '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M20.5 3.5A11.8 11.8 0 0 0 12 0C5.4 0 0 5.4 0 12c0 2.1.5 4.2 1.6 6L0 24l6.2-1.6c1.8 1 3.8 1.5 5.8 1.5 6.6 0 12-5.4 12-12 0-3.2-1.2-6.2-3.5-8.4zM12 21.8c-1.8 0-3.5-.5-5.1-1.4l-.4-.2-3.7 1 1-3.6-.2-.4A9.8 9.8 0 0 1 2.2 12c0-5.4 4.4-9.8 9.8-9.8 2.6 0 5.1 1 6.9 2.9a9.8 9.8 0 0 1 2.9 6.9c0 5.4-4.4 9.8-9.8 9.8zm5.4-7.3c-.3-.1-1.7-.9-2-1-.3-.1-.5-.1-.7.1-.2.3-.8 1-.9 1.2-.2.2-.3.2-.6.1-.3-.1-1.2-.5-2.4-1.5-.9-.8-1.5-1.8-1.7-2.1-.2-.3 0-.5.1-.6.1-.1.3-.3.4-.5.2-.2.2-.3.3-.5.1-.2 0-.4 0-.5-.1-.1-.7-1.6-.9-2.2-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.5s1.1 2.9 1.2 3.1c.2.2 2.1 3.2 5.1 4.5.7.3 1.3.5 1.7.6.7.2 1.4.2 1.9.1.6-.1 1.7-.7 2-1.4.2-.7.2-1.3.2-1.4-.1-.1-.3-.2-.6-.3z"/></svg>' +
            '<span>Pedir por WhatsApp</span>';
          asignarTextoWa(ultimoTextoWa);
          cont.appendChild(btnWaEl);
        }
      }

      function actualizarDireccion(direccion, zona) {
        const texto = direccion
          ? 'Hola, verifiqué mi dirección (' + direccion + (zona ? ' - ' + zona : '') + ') en el mapa de cobertura y quisiera hacer un pedido.'
          : '';
        asignarTextoWa(texto);
      }

      function actualizarCundi(grupoObj, muniObj) {
        if (muniObj) {
          asignarTextoWa('Hola, quiero hacer un pedido con envío a ' + muniObj.nombre + ' (' + muniObj.grupoNombre + ') y quisiera más información.');
        } else if (grupoObj) {
          asignarTextoWa('Hola, quiero hacer un pedido con envío a la zona ' + grupoObj.nombre + ' y quisiera más información.');
        } else {
          asignarTextoWa('');
        }
      }

      function actualizarNacional(ciudadObj) {
        const texto = ciudadObj
          ? 'Hola, quiero hacer un pedido con envío nacional a ' + ciudadObj.ciudad + ' (sale ' + ciudadObj.diaParte + ', llega ' + ciudadObj.diaLlega + ') y quisiera más información.'
          : 'Hola, quisiera información para un envío nacional.';
        asignarTextoWa(texto);
      }

      reconstruir();
      return {
        reconstruir: reconstruir,
        actualizarDireccion: actualizarDireccion,
        actualizarCundi: actualizarCundi,
        actualizarNacional: actualizarNacional
      };
    })();

    function animarSubtitulo(nuevoTexto, direccion) {
      const wrap = $('subtituloWrap');
      const viejo = wrap.querySelector('.subtituloSlot:not(.saliendoArriba):not(.saliendoAbajo)');
      if (viejo && viejo.textContent === nuevoTexto) return;

      const nuevo = document.createElement('span');
      nuevo.className = 'subtituloSlot ' + (direccion > 0 ? 'entrandoAbajo' : 'entrandoArriba');
      nuevo.textContent = nuevoTexto;
      wrap.appendChild(nuevo);
      void nuevo.offsetWidth;

      if (viejo) {
        viejo.classList.add(direccion > 0 ? 'saliendoArriba' : 'saliendoAbajo');
        setTimeout(function () { viejo.remove(); }, 450);
      }
      nuevo.classList.remove('entrandoAbajo', 'entrandoArriba');
    }

    // =====================================================================
    //  LÓGICA DEL MAPA (BOGOTÁ + CUNDINAMARCA + NACIONAL)
    // =====================================================================
    const MapaApp = (function () {
      const contenedor = $('mapaCobertura');
      const pildoraCarga = $('pildoraCargaMapa');
      let mapa = null, grupoZona = null, limitesTotales = null;
      let capasPorId = {};
      let limitesPorId = {};
      let marcadoresOrigen = [], marcadorDestino = null;
      let destinoActual = null;
      let datosCargados = { zonas: [], cundinamarca: [], nacionales: [], origen: null, logoUrl: '' };
      let modoActualMapa = 'regional';

      function calcularLimitesPoligonos(poligonos) {
        let bounds = null;
        (poligonos || []).forEach(function (poli) {
          (poli || []).forEach(function (anillo) {
            (anillo || []).forEach(function (pt) {
              const ll = L.latLng(pt[1], pt[0]);
              bounds = bounds ? bounds.extend(ll) : L.latLngBounds(ll, ll);
            });
          });
        });
        return bounds;
      }

      function convertirPoligonosLeaflet(poligonos) {
        return (poligonos || []).map(function (poli) {
          return (poli || []).map(function (anillo) {
            return (anillo || []).map(function (pt) { return [pt[1], pt[0]]; });
          });
        });
      }

      function iconoOrigen(logoUrl) {
        const src = escUrl(logoUrl) || ($('logoCabecera') ? escUrl($('logoCabecera').src) : '');
        return L.divIcon({
          className: 'marcadorSinFondo',
          iconSize: [42, 42],
          iconAnchor: [21, 21],
          html: '<div class="pinLogoMapa">' + (src ? '<img src="' + escHtml(src) + '" alt="">' : '📍') + '</div>'
        });
      }

      function iconoDestino() {
        return L.divIcon({
          className: 'marcadorSinFondo',
          iconSize: [30, 42],
          iconAnchor: [15, 42],
          html: '<svg width="30" height="42" viewBox="0 0 30 42" xmlns="http://www.w3.org/2000/svg" style="filter:drop-shadow(0 2px 3px rgba(0,0,0,.6))">' +
                '<path d="M15 1C7.3 1 1 7.3 1 15c0 10.5 14 26 14 26s14-15.5 14-26C29 7.3 22.7 1 15 1z" fill="#e53935" stroke="#8e1b1b" stroke-width="1.5"/>' +
                '<circle cx="15" cy="15" r="5.5" fill="#7a1010"/></svg>'
        });
      }

      function iniciar() {
        if (mapa || typeof L === 'undefined') return;
        mapa = L.map(contenedor, { scrollWheelZoom: true, dragging: true, minZoom: 5, maxZoom: 19, preferCanvas: true });
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          className: 'teselasAdaptables',
          updateWhenZooming: false,
          attribution: '&copy; OpenStreetMap'
        }).addTo(mapa);
        mapa.setView([4.7110, -74.0721], 12);
      }

      function limpiarCapas() {
        if (mapa) mapa.stop();
        if (grupoZona) { mapa.removeLayer(grupoZona); grupoZona = null; }
        marcadoresOrigen.forEach(function (mk) { mapa.removeLayer(mk); });
        marcadoresOrigen = [];
        if (marcadorDestino) { mapa.removeLayer(marcadorDestino); marcadorDestino = null; }
        limitesTotales = null;
        capasPorId = {};
        limitesPorId = {};
      }

      function pintarRegional() {
        modoActualMapa = 'regional';
        if (!mapa) return;
        limpiarCapas();

        const grupo = L.layerGroup();
        const leyenda = $('leyendaMapa');
        leyenda.innerHTML = '';

        if (datosCargados.zonas && datosCargados.zonas.length) {
          datosCargados.zonas.forEach(function (z) {
            const colorSeguro = escColor(z.color);
            const anillosLeaflet = convertirPoligonosLeaflet(z.poligonos);
            L.polygon(anillosLeaflet, {
              color: colorSeguro,
              weight: 2.5,
              opacity: 0.95,
              fillColor: colorSeguro,
              fillOpacity: 0.28,
              interactive: false
            }).addTo(grupo);

            const b = calcularLimitesPoligonos(z.poligonos);
            if (b && b.isValid()) {
              limitesTotales = limitesTotales ? limitesTotales.extend(b) : b;
            }

            const item = document.createElement('span');
            item.className = 'leyendaItem';
            item.innerHTML =
              '<span class="leyendaColor" style="background:' + colorSeguro + '55; border:1.5px solid ' + colorSeguro + ';"></span>' +
              '<span>' + escHtml(z.nombre) + ' (' + escHtml(formatearPesos(z.tarifa)) + ')</span>';
            leyenda.appendChild(item);
          });

          leyenda.style.display = 'flex';
        } else {
          leyenda.style.display = 'none';
        }

        grupo.addTo(mapa);
        grupoZona = grupo;

        const listaPins = (Array.isArray(CONFIG_INICIAL.sedes) && CONFIG_INICIAL.sedes.length > 0)
          ? CONFIG_INICIAL.sedes.map(function (s) { return s.coords; }).filter(Boolean)
          : (datosCargados.origen ? [datosCargados.origen] : []);

        listaPins.forEach(function (pt) {
          const mk = L.marker([pt.lat, pt.lng], {
            icon: iconoOrigen(datosCargados.logoUrl),
            interactive: false,
            zIndexOffset: 500
          }).addTo(mapa);
          marcadoresOrigen.push(mk);
        });

        if (destinoActual) {
          marcadorDestino = L.marker([destinoActual.lat, destinoActual.lng], {
            icon: iconoDestino(),
            interactive: false,
            zIndexOffset: 1000
          }).addTo(mapa);
        }

        ajustarVista(16);
      }

      function pintarGrupoCundi(grupoObj) {
        modoActualMapa = 'cundi';
        if (!mapa || !grupoObj) return;
        limpiarCapas();
        $('leyendaMapa').style.display = 'none';

        const grupo = L.layerGroup();
        const colorGrupo = escColor(grupoObj.color);

        if (grupoObj.poligonosContenedor && grupoObj.poligonosContenedor.length) {
          const anillosCont = convertirPoligonosLeaflet(grupoObj.poligonosContenedor);
          L.polygon(anillosCont, {
            color: colorGrupo,
            weight: 3,
            opacity: 0.95,
            dashArray: '6, 5',
            fill: false,
            fillOpacity: 0,
            interactive: false
          }).addTo(grupo);

          const bCont = calcularLimitesPoligonos(grupoObj.poligonosContenedor);
          if (bCont && bCont.isValid()) {
            limitesTotales = limitesTotales ? limitesTotales.extend(bCont) : bCont;
          }
        }

        (grupoObj.municipios || []).forEach(function (m) {
          if (!m.poligonos || !m.poligonos.length) return;
          const colorM = escColor(m.color);
          const anillosM = convertirPoligonosLeaflet(m.poligonos);
          const capaM = L.polygon(anillosM, {
            color: colorM,
            weight: 2,
            opacity: 0.9,
            fillColor: colorM,
            fillOpacity: 0.25
          }).addTo(grupo);

          capaM.on('click', function () {
            if (window.seleccionarMunicipioCundi) window.seleccionarMunicipioCundi(m.id);
          });

          const bM = calcularLimitesPoligonos(m.poligonos);
          capasPorId[m.id] = capaM;
          if (bM && bM.isValid()) {
            limitesPorId[m.id] = bM;
            limitesTotales = limitesTotales ? limitesTotales.extend(bM) : bM;
          }
        });

        grupo.addTo(mapa);
        grupoZona = grupo;
        ajustarVista(12);
      }

      function pintarNacional() {
        modoActualMapa = 'nacional';
        if (!mapa) return;
        limpiarCapas();
        $('leyendaMapa').style.display = 'none';

        const grupo = L.layerGroup();

        if (datosCargados.nacionales && datosCargados.nacionales.length) {
          datosCargados.nacionales.forEach(function (c) {
            const colorC = escColor(c.color);
            const anillosLeaflet = convertirPoligonosLeaflet(c.poligonos);
            const capa = L.polygon(anillosLeaflet, {
              color: colorC,
              weight: 2.5,
              opacity: 0.95,
              fillColor: colorC,
              fillOpacity: 0.28
            }).addTo(grupo);

            capa.on('click', function () {
              if (window.seleccionarCiudadNacional) window.seleccionarCiudadNacional(c.id);
            });

            const b = calcularLimitesPoligonos(c.poligonos);
            capasPorId[c.id] = capa;
            if (b && b.isValid()) {
              limitesPorId[c.id] = b;
              limitesTotales = limitesTotales ? limitesTotales.extend(b) : b;
            }
          });
        }

        grupo.addTo(mapa);
        grupoZona = grupo;
        ajustarVista(12);
      }

      function enfocarElementoMapa(idElemento, maxZ) {
        if (!mapa) return;
        Object.keys(capasPorId).forEach(function (id) {
          const esActiva = id === idElemento;
          capasPorId[id].setStyle({
            weight: esActiva ? 3.5 : 2,
            fillOpacity: esActiva ? 0.44 : 0.16
          });
          if (esActiva) capasPorId[id].bringToFront();
        });

        const capa = capasPorId[idElemento];
        const bounds = (capa && typeof capa.getBounds === 'function' && capa.getBounds().isValid())
          ? capa.getBounds()
          : limitesPorId[idElemento];

        if (bounds && bounds.isValid()) {
          mapa.stop();
          mapa.invalidateSize();
          mapa.fitBounds(bounds, { padding: [28, 28], maxZoom: maxZ || 12, animate: true });
        }
      }

      function verTodoGrupoActual(maxZ) {
        Object.keys(capasPorId).forEach(function (id) {
          capasPorId[id].setStyle({ weight: 2.5, fillOpacity: 0.26 });
        });
        ajustarVista(maxZ || 12);
      }

      function dibujarZona(data) {
        if (pildoraCarga) pildoraCarga.classList.add('oculta');
        if (!data) return;
        if (!mapa) iniciar();
        if (!mapa) return;

        if (data.error) {
          $('msjCobertura').className = 'error';
          $('msjCobertura').textContent = data.error;
        }
        const logoSeguro = escUrl(data.logoUrl);
        if (logoSeguro) {
          if ($('logoCabecera')) $('logoCabecera').src = logoSeguro;
          if ($('logoVisorCatalogo')) $('logoVisorCatalogo').src = logoSeguro;
        }

        datosCargados = {
          zonas: data.zonas || [],
          cundinamarca: data.cundinamarca || [],
          nacionales: data.nacionales || [],
          origen: data.origen || null,
          logoUrl: logoSeguro
        };

        if (window.iniciarControlCundinamarca) {
          window.iniciarControlCundinamarca(datosCargados.cundinamarca);
        }
        if (window.renderizarListaCiudadesNacionales) {
          window.renderizarListaCiudadesNacionales(datosCargados.nacionales);
        }

        if (modoActualMapa === 'nacional') {
          pintarNacional();
        } else {
          pintarRegional();
        }
      }

      function ponerDestino(d) {
        destinoActual = (d && isFinite(d.lat) && isFinite(d.lng)) ? { lat: Number(d.lat), lng: Number(d.lng) } : null;
        if (marcadorDestino) { mapa.removeLayer(marcadorDestino); marcadorDestino = null; }
        if (destinoActual && modoActualMapa === 'regional') {
          marcadorDestino = L.marker([destinoActual.lat, destinoActual.lng], {
            icon: iconoDestino(),
            interactive: false,
            zIndexOffset: 1000
          }).addTo(mapa);
        }
        if (modoActualMapa === 'regional') ajustarVista(16);
      }

      function ajustarVista(maxZ) {
        if (!mapa) return;
        mapa.stop();
        mapa.invalidateSize();
        let b = limitesTotales ? L.latLngBounds(limitesTotales.getSouthWest(), limitesTotales.getNorthEast()) : null;
        if (destinoActual && modoActualMapa === 'regional') {
          const p = L.latLng(destinoActual.lat, destinoActual.lng);
          b = b ? b.extend(p) : L.latLngBounds(p, p);
        }
        if (b && b.isValid()) {
          mapa.fitBounds(b, { padding: [22, 22], maxZoom: maxZ || 16, animate: true });
        } else if (modoActualMapa === 'nacional') {
          mapa.setView([4.6, -74.1], 5, { animate: true });
        }
      }

      function refrescarTamano() {
        if (!mapa) iniciar();
        ajustarVista(modoActualMapa === 'regional' ? 16 : 12);
      }

      let zonasIniciadas = false;
      function cargarZonasSiHaceFalta(forzar) {
        if (!mapa) iniciar();
        if (zonasIniciadas && !forzar) {
          refrescarTamano();
          return;
        }
        zonasIniciadas = true;
        if (pildoraCarga) pildoraCarga.classList.remove('oculta');
        llamarAppsScript('zonas')
          .then(dibujarZona)
          .catch(function (err) {
            zonasIniciadas = false;
            if (pildoraCarga) pildoraCarga.classList.add('oculta');
            $('msjCobertura').className = 'error';
            $('msjCobertura').textContent = 'Error cargando zonas: ' + (err && err.message ? err.message : err);
          });
      }

      if (typeof L !== 'undefined') {
        iniciar();
      } else {
        window.addEventListener('load', iniciar, { once: true });
      }

      window.MapaApp = {
        ponerDestino: ponerDestino,
        pintarRegional: pintarRegional,
        pintarGrupoCundi: pintarGrupoCundi,
        pintarNacional: pintarNacional,
        enfocarElementoMapa: enfocarElementoMapa,
        verTodoGrupoActual: verTodoGrupoActual,
        refrescarTamano: refrescarTamano,
        cargarZonasSiHaceFalta: cargarZonasSiHaceFalta,
        obtenerDatosCargados: function () { return datosCargados; }
      };
      return window.MapaApp;
    })();

    // =====================================================================
    //  CONTROL CUNDINAMARCA
    // =====================================================================
    (function () {
      const wrapEl = $('seccionCundiWrap');
      const switchEl = $('switchCundi');
      const thumbEl = $('thumbCundi');
      const panelEl = $('panelMunicipiosCundi');
      const bannerEl = $('bannerCondicionesCundi');
      const listaEl = $('listaMunicipiosCundi');
      const btnVolverBogota = $('btnVolverBogota');
      const bloqueRegional = $('bloqueRegional');

      let grupos = [];
      let indiceActivo = -1;
      let botonesSegmento = [];

      function maxDesplazamientoSegmento() {
        const cols = Math.max(1, grupos.length);
        return (switchEl.clientWidth - 8) / cols;
      }

      function activarGrupo(idx) {
        if (idx < 0 || idx >= grupos.length) return;
        indiceActivo = idx;
        const g = grupos[idx];

        const paso = maxDesplazamientoSegmento();
        const tx = idx * paso;
        thumbEl.classList.remove('sinSeleccion');
        thumbEl.style.setProperty('--tx', tx + 'px');
        thumbEl.style.transform = 'translateX(' + tx + 'px)';

        botonesSegmento.forEach(function (b, i) {
          const act = i === idx;
          b.classList.toggle('activa', act);
          b.setAttribute('aria-selected', String(act));
        });

        bloqueRegional.classList.add('oculto');
        btnVolverBogota.style.display = 'inline-block';
        panelEl.classList.remove('oculto');

        bannerEl.innerHTML =
          '<span>Domicilio: <strong>' + escHtml(formatearPesos(g.tarifa)) + '</strong></span>' +
          (g.minimo > 0 ? '<span class="badgeMinimo">Mínimo ' + escHtml(formatearPesos(g.minimo)) + '</span>' : '');

        renderizarMunicipios(g);
        MapaApp.pintarGrupoCundi(g);
        BotonesApp.actualizarCundi(g, null);
        autoScrollAlDesplegar(panelEl, 380);
      }

      function resetearABogota(repintarMapa, mostrarDirecciones) {
        indiceActivo = -1;
        thumbEl.classList.add('sinSeleccion');
        botonesSegmento.forEach(function (b) {
          b.classList.remove('activa');
          b.setAttribute('aria-selected', 'false');
        });
        btnVolverBogota.style.display = 'none';
        panelEl.classList.add('oculto');

        if (mostrarDirecciones !== false) {
          bloqueRegional.classList.remove('oculto');
        }

        if (repintarMapa) {
          MapaApp.pintarRegional();
          BotonesApp.actualizarDireccion($('direccionFinal').value.trim(), '');
        }
      }

      function renderizarMunicipios(g) {
        listaEl.innerHTML = '';
        if (!g.municipios || !g.municipios.length) {
          listaEl.innerHTML = '<div class="listaCiudadesVacia">No hay municipios cargados en esta zona.</div>';
          return;
        }

        g.municipios.forEach(function (m) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'filaCiudad';
          btn.dataset.id = m.id;
          btn.innerHTML =
            '<div class="ciudadIzq">' +
              '<span class="puntoCiudad" style="background:' + escColor(m.color) + ';"></span>' +
              '<div class="ciudadInfo">' +
                '<span class="ciudadNombre">' + escHtml(m.nombre) + '</span>' +
                '<div class="ciudadDias">' +
                  '<span class="chipDia">Zona ' + escHtml(g.nombre) + '</span>' +
                '</div>' +
              '</div>' +
            '</div>' +
            '<div class="ciudadDer">' +
              '<span class="ciudadTarifa">' + escHtml(formatearPesos(m.tarifa)) + '</span>' +
              '<span class="checkCiudad">' +
                '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>' +
              '</span>' +
            '</div>';

          btn.addEventListener('click', function () {
            seleccionarMunicipio(m.id);
          });
          listaEl.appendChild(btn);
        });
      }

      function seleccionarMunicipio(idMuni) {
        if (indiceActivo < 0 || !grupos[indiceActivo]) return;
        const g = grupos[indiceActivo];
        const filas = Array.from(listaEl.querySelectorAll('.filaCiudad'));
        filas.forEach(function (f) {
          f.classList.toggle('activa', f.dataset.id === idMuni);
        });
        const muniObj = g.municipios.find(function (x) { return x.id === idMuni; });
        if (muniObj) {
          MapaApp.enfocarElementoMapa(idMuni, 12);
          BotonesApp.actualizarCundi(g, muniObj);
        }
      }

      function iniciar(listaGrupos) {
        grupos = listaGrupos || [];
        if (!grupos.length) {
          wrapEl.style.display = 'none';
          return;
        }

        wrapEl.style.display = 'block';
        switchEl.style.setProperty('--cols', String(grupos.length));
        Array.from(switchEl.querySelectorAll('.liquidOpcion')).forEach(function (b) { b.remove(); });
        botonesSegmento = [];

        grupos.forEach(function (g, idx) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'liquidOpcion';
          btn.setAttribute('role', 'tab');
          btn.setAttribute('aria-selected', 'false');
          btn.innerHTML =
            '<span class="puntoSegmento" style="background:' + escColor(g.color) + ';"></span>' +
            '<span>' + escHtml(g.nombre) + '</span>';

          btn.addEventListener('click', function () {
            if (indiceActivo === idx) {
              resetearABogota(true, true);
            } else {
              activarGrupo(idx);
            }
          });

          switchEl.appendChild(btn);
          botonesSegmento.push(btn);
        });
      }

      btnVolverBogota.addEventListener('click', function () { resetearABogota(true, true); });

      window.addEventListener('resize', function () {
        if (indiceActivo >= 0) {
          const tx = indiceActivo * maxDesplazamientoSegmento();
          thumbEl.style.setProperty('--tx', tx + 'px');
          thumbEl.style.transform = 'translateX(' + tx + 'px)';
        }
      });

      window.iniciarControlCundinamarca = iniciar;
      window.seleccionarMunicipioCundi = seleccionarMunicipio;
      window.resetearCundinamarcaABogota = resetearABogota;
      window.activarGrupoCundi = activarGrupo;
    })();

    // =====================================================================
    //  LISTA SCROLLEABLE DE CIUDADES NACIONALES ESTILO iOS
    // =====================================================================
    (function () {
      const listaEl = $('listaCiudadesIos');
      const btnTodas = $('btnVerTodasCiudades');
      let ciudadesActuales = [];

      function renderizar(lista) {
        ciudadesActuales = lista || [];
        listaEl.innerHTML = '';

        if (!ciudadesActuales.length) {
          btnTodas.style.display = 'none';
          listaEl.innerHTML = '<div class="listaCiudadesVacia">Pronto habilitaremos destinos nacionales.</div>';
          return;
        }

        btnTodas.style.display = 'inline-block';
        ciudadesActuales.forEach(function (c) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'filaCiudad';
          btn.dataset.id = c.id;
          btn.innerHTML =
            '<div class="ciudadIzq">' +
              '<span class="puntoCiudad" style="background:' + escColor(c.color) + ';"></span>' +
              '<div class="ciudadInfo">' +
                '<span class="ciudadNombre">' + escHtml(c.ciudad) + '</span>' +
                '<div class="ciudadDias">' +
                  '<span class="chipDia">Sale: <strong>' + escHtml(c.diaParte) + '</strong></span>' +
                  '<span class="chipDia">Llega: <strong>' + escHtml(c.diaLlega) + '</strong></span>' +
                '</div>' +
              '</div>' +
            '</div>' +
            '<div class="ciudadDer">' +
              '<span class="ciudadTarifa">' + escHtml(formatearPesos(c.tarifa)) + '</span>' +
              '<span class="checkCiudad">' +
                '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>' +
              '</span>' +
            '</div>';

          btn.addEventListener('click', function () { seleccionarCiudad(c.id); });
          listaEl.appendChild(btn);
        });
      }

      function seleccionarCiudad(id) {
        const filas = Array.from(listaEl.querySelectorAll('.filaCiudad'));
        let filaActiva = null;
        filas.forEach(function (f) {
          const activa = f.dataset.id === id;
          f.classList.toggle('activa', activa);
          if (activa) filaActiva = f;
        });

        // Centra la ciudad seleccionada dentro del contenedor con scroll
        if (filaActiva) {
          const topDestino =
            filaActiva.offsetTop -
            (listaEl.clientHeight / 2) +
            (filaActiva.offsetHeight / 2);
          listaEl.scrollTo({
            top: Math.max(0, topDestino),
            behavior: 'smooth'
          });
        }

        const obj = ciudadesActuales.find(function (x) { return x.id === id; });
        if (obj) {
          MapaApp.enfocarElementoMapa(id, 12);
          BotonesApp.actualizarNacional(obj);
        }
      }

      function limpiarSeleccion() {
        Array.from(listaEl.querySelectorAll('.filaCiudad')).forEach(function (f) { f.classList.remove('activa'); });
      }

      btnTodas.addEventListener('click', function () {
        limpiarSeleccion();
        MapaApp.verTodoGrupoActual(12);
        BotonesApp.actualizarNacional(null);
      });

      window.renderizarListaCiudadesNacionales = renderizar;
      window.seleccionarCiudadNacional = seleccionarCiudad;
      window.limpiarSeleccionNacional = limpiarSeleccion;
    })();

    // =====================================================================
    //  CONTROL DE DIRECCIÓN EN VISTA MAPA
    // =====================================================================
    (function () {
      const direccionFinal = $('direccionFinal');
      const campo = $('campoDireccion');
      const btnValidar = $('btnValidarDir');
      const btnLimpiarDir = $('btnLimpiarDir');
      const msjEl = $('msjUbicacion');
      const msjCob = $('msjCobertura');
      const lista = $('resultadosDireccion');
      const btnUbic = $('btnUsarUbicacion');
      const btnManual = $('btnDireccionManual');
      const cuerpo = $('cuerpoArmador');

      let direccionValidadaOk = false;
      let modo = null, armando = false;
      let temporizador = null, secuencia = 0;

      function limpiarEnsamblador() {
  $('tipoVia').value = 'Carrera';
  $('numeroVia').value = '';
  $('letraVia').value = '';
  $('chkBis').checked = false;
  $('chkSur').checked = false;
  $('numeroPlaca1').value = '';
  $('letraPlaca1').value = '';
  $('numeroPlaca2').value = '';
  $('chkEste').checked = false;
}

function actualizarBotonLimpiarDir() {
  const tieneTexto = direccionFinal.value.trim().length > 0;
  btnLimpiarDir.classList.toggle('visible', direccionValidadaOk && tieneTexto);
}

      function mensaje(txt, tipo, cargando) {
        msjEl.className = 'msjDirStatus ' + (tipo || '');
        msjEl.innerHTML = '';
        if (!txt) return;
        if (cargando) {
          const spin = document.createElement('span');
          spin.className = 'spinnerCarga';
          spin.setAttribute('aria-hidden', 'true');
          msjEl.appendChild(spin);
        }
        const spanTxt = document.createElement('span');
        spanTxt.textContent = txt;
        msjEl.appendChild(spanTxt);
      }

      function invalidarResultado() {
        secuencia++;
        msjCob.textContent = '';
        msjCob.className = '';
        MapaApp.ponerDestino(null);
        BotonesApp.actualizarDireccion('', '');
        AlertaApp.cerrar();
        direccionValidadaOk = false;
        actualizarBotonLimpiarDir();
      }

      function actualizarVisibilidadBotonValidar() {
        const dir = direccionFinal.value.trim();
        const mostrar = (modo === 'manual' && dir.length >= 5);
        btnValidar.classList.toggle('visible', mostrar);
      }

      function pintar() {
        const manual = modo === 'manual';
        const editable = manual && !armando;
        cuerpo.classList.toggle('abierto', manual && armando);
        btnManual.classList.toggle('activo', manual);
        btnUbic.classList.toggle('activo', modo === 'ubi');
        direccionFinal.readOnly = !editable;

        if (!manual) {
          direccionFinal.placeholder = 'Elige "Mi Ubicación" o "Quiero armarla"';
        } else if (armando) {
          direccionFinal.placeholder = 'Toca para escribirla';
        } else {
          direccionFinal.placeholder = 'Escribe tu dirección. Ej: Calle 152 #16-93';
        }

        campo.classList.toggle('escribiendo', editable);
        campo.classList.toggle('tocable', manual && armando);
        if (!editable) lista.innerHTML = '';
        actualizarVisibilidadBotonValidar();
      }

      function ejecutarValidacionManual() {
        const direccion = direccionFinal.value.trim();
        if (direccion.length < 5) return;

        if (window.resetearCundinamarcaABogota) window.resetearCundinamarcaABogota(true, true);

        const mio = ++secuencia;
        lista.innerHTML = '';
        btnValidar.disabled = true;
        btnValidar.textContent = 'Validando...';
        msjCob.textContent = '';

        llamarAppsScript('verificar', { direccion: direccion })
          .then(function (res) {
            btnValidar.disabled = false;
            btnValidar.textContent = 'Validar';
            if (mio !== secuencia) return;

            MapaApp.ponerDestino(res.destino);
            if (res.ok) {
              BotonesApp.actualizarDireccion(direccion, res.zona);
              AlertaApp.mostrar(true, '¡Sí tenemos cobertura!', res.msj);
              direccionValidadaOk = true;
              actualizarBotonLimpiarDir();
              if (window.PedidoDireccionStore) {
                window.PedidoDireccionStore.guardarDesdeMapa(direccion, res);
              }
            } else {
              BotonesApp.actualizarDireccion('', '');
              AlertaApp.mostrar(false, 'Fuera de cobertura', res.msj);
            }
          })
          .catch(function () {
            btnValidar.disabled = false;
            btnValidar.textContent = 'Validar';
            if (mio !== secuencia) return;
            AlertaApp.mostrar(false, 'Error de conexión', 'No pudimos verificar la dirección. Intenta de nuevo.');
          });
      }

      function actualizarDireccionFinal() {
        const via = $('tipoVia').value, num1 = $('numeroVia').value, letra = $('letraVia').value;
        const bis = $('chkBis').checked, sur = $('chkSur').checked;
        const num2 = $('numeroPlaca1').value, letraPlaca1 = $('letraPlaca1').value;
        const num3 = $('numeroPlaca2').value, este = $('chkEste').checked;

        let principal = via;
        if (num1) principal += ' ' + num1;
        if (letra) principal += ' ' + letra;
        if (bis) principal += ' Bis';
        if (sur) principal += ' Sur';

        let placa = '';
        if (num2 || num3) {
          placa = ' #' + (num2 || '0') + (letraPlaca1 || '') + '-' + (num3 || '00');
          if (este) placa += ' Este';
        }

        direccionFinal.value = (principal + placa).trim();
        invalidarResultado();
        actualizarVisibilidadBotonValidar();
      }

      function aplicarPartes(p) {
        $('tipoVia').value = p.via;
        $('numeroVia').value = p.num1;
        $('letraVia').value = p.letra || '';
        $('chkBis').checked = !!p.bis;
        $('chkSur').checked = !!p.sur;
        $('numeroPlaca1').value = p.num2;
        $('letraPlaca1').value = p.letra2 || '';
        $('numeroPlaca2').value = p.num3;
        $('chkEste').checked = !!p.este;
        actualizarDireccionFinal();
      }

      btnValidar.addEventListener('click', ejecutarValidacionManual);
      btnLimpiarDir.addEventListener('click', function (e) {
        e.stopPropagation();
        clearTimeout(temporizador);
        direccionFinal.value = '';
        limpiarEnsamblador();
        modo = null;
        armando = false;
        invalidarResultado();
        if (window.PedidoDireccionStore) window.PedidoDireccionStore.limpiar();
        mensaje('');
        pintar();
      });

      btnUbic.addEventListener('click', function () {
        clearTimeout(temporizador);
        invalidarResultado();
        if (window.resetearCundinamarcaABogota) window.resetearCundinamarcaABogota(true, true);
        modo = 'ubi'; armando = false; pintar();
        if (!navigator.geolocation) {
          mensaje('Tu navegador no permite usar la ubicación.', 'error', false);
          return;
        }
        mensaje('Buscando tu ubicación...', '', true);
        const mio = ++secuencia;
        navigator.geolocation.getCurrentPosition(function (pos) {
          if (mio !== secuencia || modo !== 'ubi') return;
          llamarAppsScript('ubicacion', { lat: pos.coords.latitude, lng: pos.coords.longitude })
            .then(function (r) {
              if (mio !== secuencia || modo !== 'ubi') return;
              if (r && r.ok) {
                aplicarPartes(r.partes);
                direccionFinal.value = r.texto;
                MapaApp.ponerDestino({ lat: r.lat, lng: r.lng });
                mensaje('Ubicación detectada.', 'ok', false);
                llamarAppsScript('verificar', { direccion: r.texto })
                  .then(function (res) {
                    if (res && res.ok) {
                      BotonesApp.actualizarDireccion(r.texto, res.zona);
                      direccionValidadaOk = true;
                      actualizarBotonLimpiarDir();
                      AlertaApp.mostrar(true, '¡Sí tenemos cobertura!', res.msj);
                      if (window.PedidoDireccionStore) {
                        window.PedidoDireccionStore.guardarDesdeMapa(r.texto, res);
                      }
                    } else {
                      AlertaApp.mostrar(false, 'Fuera de cobertura', (res && res.msj) || 'Tu ubicación está fuera de cobertura.');
                    }
                  })
                  .catch(function () {});
              } else {
                if (r && r.lat) MapaApp.ponerDestino({ lat: r.lat, lng: r.lng });
                const errMsj = (r && r.msj) || 'No pudimos leer tu dirección exacta.';
                mensaje(errMsj, 'error', false);
                if (r && r.fuera) AlertaApp.mostrar(false, 'Fuera de cobertura', errMsj);
              }
            })
            .catch(function () {
              if (mio === secuencia) mensaje('Error de conexión al consultar ubicación.', 'error', false);
            });
        }, function () {
          if (mio === secuencia) mensaje('Activa los permisos de ubicación o usa "Quiero armarla".', 'error', false);
        }, { enableHighAccuracy: true, timeout: 15000 });
      });

      btnManual.addEventListener('click', function () {
        invalidarResultado();
        if (modo === 'manual') {
          modo = null; armando = false; pintar(); mensaje('');
          return;
        }
        modo = 'manual'; armando = true; pintar(); mensaje('');
        autoScrollAlDesplegar(cuerpo, 380);
      });

      direccionFinal.addEventListener('click', function () {
        if (modo !== 'manual') return;
        if (armando) {
          armando = false; pintar(); mensaje(''); direccionFinal.focus();
        } else if (!direccionFinal.value.trim()) {
          armando = true; pintar(); mensaje('');
        }
      });

      direccionFinal.addEventListener('input', function () {
        if (modo !== 'manual' || armando) return;
        invalidarResultado();
        actualizarVisibilidadBotonValidar();
        clearTimeout(temporizador);
        temporizador = setTimeout(buscar, 450);
      });

      direccionFinal.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' && modo === 'manual' && direccionFinal.value.trim().length >= 5) {
          e.preventDefault();
          ejecutarValidacionManual();
        }
      });

      function buscar() {
        const q = direccionFinal.value.trim();
        const mio = ++secuencia;
        if (q.length < 5) { lista.innerHTML = ''; mensaje(''); return; }
        mensaje('Buscando sugerencias...', '', true);
        llamarAppsScript('buscar', { q: q })
          .then(function (r) {
            if (mio !== secuencia || modo !== 'manual' || armando) return;
            lista.innerHTML = '';
            if (r && r.resultados && r.resultados.length) {
              mensaje('Elige una sugerencia o presiona Validar:', '', false);
              r.resultados.forEach(function (d) {
                const b = document.createElement('button');
                b.type = 'button'; b.className = 'itemDir'; b.textContent = d.texto;
                if (d.barrio) {
                  const s = document.createElement('small');
                  s.textContent = d.barrio;
                  b.appendChild(s);
                }
                b.addEventListener('click', function () {
                  aplicarPartes(d.partes);
                  armando = true; pintar();
                  mensaje('Presiona "Validar" para comprobar cobertura.', '', false);
                });
                lista.appendChild(b);
              });
            } else {
              mensaje('Presiona "Validar" para comprobar tu dirección.', '', false);
            }
          })
          .catch(function () {});
      }

      ['tipoVia', 'letraVia', 'letraPlaca1', 'numeroPlaca2', 'chkBis', 'chkSur', 'chkEste'].forEach(function (id) {
        $(id).addEventListener('change', actualizarDireccionFinal);
      });
      ['numeroVia', 'numeroPlaca1'].forEach(function (id) {
        $(id).addEventListener('input', actualizarDireccionFinal);
      });

      pintar();
    })();

    // =====================================================================
    //  CONTROLADOR DEL SWITCH LIQUID GLASS PRINCIPAL (REGIONAL <-> NACIONAL)
    // =====================================================================
    (function () {
      const switchEl = $('switchCobertura');
      const thumb = $('liquidThumb');
      const opciones = Array.from(switchEl.querySelectorAll('.liquidOpcion'));
      const bloqueRegional = $('bloqueRegional');
      const bloqueCundinamarca = $('bloqueCundinamarca');
      const bloqueNacional = $('bloqueNacional');

      let indiceActual = 0;
      let presionado = false;
      let arrastrando = false;
      let pointerIdActivo = null;
      let inicioX = 0;
      let txActual = 0;

      function maxDesplazamiento() {
        return switchEl.clientWidth - 8 - thumb.offsetWidth;
      }

      function cambiarModo(indice, animar) {
        const nuevoIndice = indice === 1 ? 1 : 0;
        const direccion = nuevoIndice >= indiceActual ? 1 : -1;
        const cambio = nuevoIndice !== indiceActual;

        indiceActual = nuevoIndice;
        const tx = indiceActual === 1 ? maxDesplazamiento() : 0;
        txActual = tx;
        thumb.style.setProperty('--tx', tx + 'px');
        thumb.style.transform = 'translateX(' + tx + 'px)';

        opciones.forEach(function (btn, i) {
          const activo = i === indiceActual;
          btn.classList.toggle('activa', activo);
          btn.setAttribute('aria-selected', String(activo));
        });

        if (!cambio && animar) return;

        const esNacional = indiceActual === 1;
        bloqueRegional.classList.toggle('oculto', esNacional);
        bloqueCundinamarca.classList.toggle('oculto', esNacional);
        bloqueNacional.classList.toggle('oculto', !esNacional);

        if (animar) {
          animarSubtitulo(
            esNacional
              ? 'Consulta ciudades, tarifas y días de envío nacional'
              : 'Verifica si llegamos hasta tu dirección',
            direccion
          );
        }

        setTimeout(function () {
          if (esNacional) {
            if (window.limpiarSeleccionNacional) window.limpiarSeleccionNacional();
            MapaApp.pintarNacional();
            BotonesApp.actualizarNacional(null);
          } else {
            if (window.resetearCundinamarcaABogota) window.resetearCundinamarcaABogota(false, true);
            MapaApp.pintarRegional();
            BotonesApp.actualizarDireccion($('direccionFinal').value.trim(), '');
          }
        }, 120);
      }

      opciones.forEach(function (btn, idx) {
        btn.addEventListener('click', function (e) {
          e.stopPropagation();
          cambiarModo(idx, true);
        });
      });

      switchEl.addEventListener('pointerdown', function (e) {
        if (e.button !== 0 && e.pointerType === 'mouse') return;
        presionado = true;
        arrastrando = false;
        pointerIdActivo = e.pointerId;
        inicioX = e.clientX;
        switchEl.classList.add('presionado');
      });

      switchEl.addEventListener('pointermove', function (e) {
        if (!presionado || e.pointerId !== pointerIdActivo) return;
        const delta = e.clientX - inicioX;

        if (!arrastrando && Math.abs(delta) > 6) {
          arrastrando = true;
          switchEl.classList.add('arrastrando');
          try { switchEl.setPointerCapture(e.pointerId); } catch (_) {}
        }
        if (!arrastrando) return;

        const maxTx = maxDesplazamiento();
        const base = indiceActual === 1 ? maxTx : 0;
        const nuevoTx = Math.max(0, Math.min(maxTx, base + delta));
        txActual = nuevoTx;
        thumb.style.setProperty('--tx', nuevoTx + 'px');
        thumb.style.transform = 'translateX(' + nuevoTx + 'px) scaleX(1.06) scaleY(1.08)';

        const hoverIdx = nuevoTx >= maxTx / 2 ? 1 : 0;
        opciones.forEach(function (b, i) { b.classList.toggle('activa', i === hoverIdx); });
      });

      function finalizarPuntero(e) {
        if (!presionado || e.pointerId !== pointerIdActivo) return;
        const fueArrastre = arrastrando;
        presionado = false;
        arrastrando = false;
        pointerIdActivo = null;

        switchEl.classList.remove('presionado', 'arrastrando');
        try {
          if (switchEl.hasPointerCapture(e.pointerId)) {
            switchEl.releasePointerCapture(e.pointerId);
          }
        } catch (_) {}

        if (fueArrastre) {
          const destino = txActual >= maxDesplazamiento() / 2 ? 1 : 0;
          cambiarModo(destino, true);
        } else {
          const rect = switchEl.getBoundingClientRect();
          const mitad = rect.left + rect.width / 2;
          cambiarModo(e.clientX >= mitad ? 1 : 0, true);
        }
      }

      switchEl.addEventListener('pointerup', finalizarPuntero);
      switchEl.addEventListener('pointercancel', finalizarPuntero);
      window.addEventListener('resize', function () {
        const tx = indiceActual === 1 ? maxDesplazamiento() : 0;
        thumb.style.setProperty('--tx', tx + 'px');
        thumb.style.transform = 'translateX(' + tx + 'px)';
      });

      cambiarModo(0, false);
    })();

    // =====================================================================
    //  ALMACÉN COMPARTIDO DE DIRECCIÓN VALIDADA PARA EL FORMULARIO DE PEDIDO
    // =====================================================================
    window.PedidoDireccionStore = (function () {
      let dirValidada = null; // { direccion, zona, domicilio, destino }

      function guardarDesdeMapa(direccion, res) {
        if (!res || !res.ok || !direccion) return;
        dirValidada = {
          direccion: String(direccion).trim(),
          zona: res.zona || 'Bogotá',
          domicilio: Number(res.domicilio) || Number(CONFIG_INICIAL.tarifaDefecto) || 12000,
          destino: res.destino || null
        };
        if (window.PedidoModalApp && typeof window.PedidoModalApp.sincronizarDireccion === 'function') {
          window.PedidoModalApp.sincronizarDireccion();
        }
      }

      function limpiar() {
        dirValidada = null;
      }

      function obtener() {
        return dirValidada;
      }

      return {
        guardarDesdeMapa: guardarDesdeMapa,
        limpiar: limpiar,
        obtener: obtener
      };
    })();

    // =====================================================================
    //  MODAL DE LISTA DE PEDIDO + FORMULARIO CON MAPA Y FORMATO HOJA DE RUTA
    // =====================================================================
    window.PedidoModalApp = (function () {
      const overlay = $('overlaySheetPedido');
      const btnCerrar = $('btnCerrarSheetPedido');
      const tituloSheet = $('tituloSheetPedido');
      const subtituloSheet = $('subtituloSheetPedido');
      const bodyScroll = $('sheetBodyScroll');

      const pasoRevision = $('pasoRevisionLista');
      const pasoFormulario = $('pasoFormularioPedido');
      const footerPaso1 = $('footerPaso1');
      const footerPaso2 = $('footerPaso2');

      const contItems = $('contenedorItemsModal');
      const resumenPaso1 = $('resumenPaso1');
      const avisoMinimo = $('avisoMinimoPedido');
      const btnIniciarPedido = $('btnIniciarPedidoLista');
      const resumenPaso2 = $('resumenPaso2');
      const errorForm = $('errorFormPedido');

      const inpNombre = $('pedNombreCompleto');
      const selTipoDoc = $('pedTipoDoc');
      const inpNumDoc = $('pedNumeroDoc');
      const inpCelular = $('pedCelular');
      const inpComplemento = $('pedComplementoDir');

      // Controles del selector de dirección dentro del formulario
      const boxGuardada = $('boxDireccionGuardada');
      const lblDirGuardada = $('lblDirGuardadaTexto');
      const lblZonaGuardada = $('lblDirGuardadaZona');
      const btnCambiarDir = $('btnCambiarDirForm');
      const boxSelector = $('boxSelectorDireccionForm');

      const campoFormDir = $('campoDireccionForm');
      const dirFinalForm = $('direccionFinalForm');
      const btnValidarForm = $('btnValidarDirForm');
      const btnLimpiarForm = $('btnLimpiarDirForm');
      const btnUbicForm = $('btnUsarUbicacionForm');
      const btnManualForm = $('btnDireccionManualForm');
      const msjFormDir = $('msjUbicacionForm');
      const listaFormDir = $('resultadosDireccionForm');
      const cuerpoArmadorForm = $('cuerpoArmadorForm');
      const miniMapaEl = $('miniMapaForm');

      let dirFormValidadaOk = false;
      let pasoActual = 1;
      let modoDirForm = null, armandoDirForm = false;
      let tempBusqForm = null, seqDirForm = 0;
      let mapaMini = null, marcadorMini = null;

      function limpiarEnsambladorForm() {
  $('tipoViaForm').value = 'Carrera';
  $('numeroViaForm').value = '';
  $('letraViaForm').value = '';
  $('chkBisForm').checked = false;
  $('chkSurForm').checked = false;
  $('numeroPlaca1Form').value = '';
  $('letraPlaca1Form').value = '';
  $('numeroPlaca2Form').value = '';
  $('chkEsteForm').checked = false;
}

function actualizarBotonLimpiarForm() {
  const tieneTexto = dirFinalForm.value.trim().length > 0;
  btnLimpiarForm.classList.toggle('visible', dirFormValidadaOk && tieneTexto);
}

      function formatearDocumentoMiles(raw) {
        const digitos = String(raw || '').replace(/[^\d]/g, '');
        if (!digitos) return '';
        return digitos.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
      }

      function formatearCelularColombia(raw) {
        let digitos = String(raw || '').replace(/[^\d]/g, '');
        if (digitos.length === 12 && digitos.indexOf('57') === 0) {
          digitos = digitos.slice(2);
        }
        digitos = digitos.slice(0, 10);
        if (digitos.length <= 3) return digitos;
        if (digitos.length <= 6) return digitos.slice(0, 3) + ' ' + digitos.slice(3);
        return digitos.slice(0, 3) + ' ' + digitos.slice(3, 6) + ' ' + digitos.slice(6);
      }

      function extraerNombreYApellido(nombreCompleto) {
        const palabras = String(nombreCompleto || '')
          .trim()
          .replace(/\s+/g, ' ')
          .split(' ')
          .filter(Boolean);
        if (palabras.length === 0) return '';
        if (palabras.length === 1) return palabras[0].toUpperCase();
        if (palabras.length === 2) return (palabras[0] + ' ' + palabras[1]).toUpperCase();
        if (palabras.length === 3) return (palabras[0] + ' ' + palabras[1]).toUpperCase();
        return (palabras[0] + ' ' + palabras[2]).toUpperCase();
      }

      function mostrarErrorForm(msj) {
        if (!msj) {
          errorForm.textContent = '';
          errorForm.classList.remove('visible');
          return;
        }
        errorForm.textContent = msj;
        errorForm.classList.add('visible');
        setTimeout(function () {
          errorForm.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }, 60);
      }

      function pintarMiniMapaForm(coords) {
        if (!coords || !isFinite(coords.lat) || !isFinite(coords.lng) || typeof L === 'undefined') {
          miniMapaEl.classList.remove('visible');
          return;
        }
        miniMapaEl.classList.add('visible');
        setTimeout(function () {
          if (!mapaMini) {
            mapaMini = L.map(miniMapaEl, {
              scrollWheelZoom: false,
              dragging: true,
              zoomControl: true,
              minZoom: 11,
              maxZoom: 19
            });
            L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
              maxZoom: 19,
              className: 'teselasAdaptables',
              updateWhenZooming: false,
              attribution: '&copy; OpenStreetMap'
            }).addTo(mapaMini);
          }
          mapaMini.invalidateSize();
          if (marcadorMini) {
            mapaMini.removeLayer(marcadorMini);
            marcadorMini = null;
          }
          const icono = L.divIcon({
            className: 'marcadorSinFondo',
            iconSize: [28, 38],
            iconAnchor: [14, 38],
            html: '<svg width="28" height="38" viewBox="0 0 30 42" xmlns="http://www.w3.org/2000/svg">' +
                  '<path d="M15 1C7.3 1 1 7.3 1 15c0 10.5 14 26 14 26s14-15.5 14-26C29 7.3 22.7 1 15 1z" fill="#007AFF" stroke="#004C99" stroke-width="1.5"/>' +
                  '<circle cx="15" cy="15" r="5" fill="#FFFFFF"/></svg>'
          });
          marcadorMini = L.marker([coords.lat, coords.lng], { icon: icono, interactive: false }).addTo(mapaMini);
          mapaMini.setView([coords.lat, coords.lng], 16);
        }, 120);
      }

      function sincronizarDireccion() {
        const guardada = window.PedidoDireccionStore.obtener();
        if (guardada) {
          lblDirGuardada.textContent = guardada.direccion;
          lblZonaGuardada.textContent = 'Cobertura validada (' + guardada.zona + ') · Domicilio: ' + formatearPesos(guardada.domicilio);
          boxGuardada.style.display = 'flex';
          boxSelector.style.display = 'none';
        } else {
          boxGuardada.style.display = 'none';
          boxSelector.style.display = 'block';
        }
        renderizarResumenes();
      }

      btnCambiarDir.addEventListener('click', function () {
        window.PedidoDireccionStore.limpiar();
        sincronizarDireccion();
        modoDirForm = 'manual';
        armandoDirForm = true;
        pintarSelectorDirForm();
      });

      function mensajeDirForm(txt, tipo, cargando) {
        msjFormDir.className = 'msjDirStatus ' + (tipo || '');
        msjFormDir.innerHTML = '';
        if (!txt) return;
        if (cargando) {
          const spin = document.createElement('span');
          spin.className = 'spinnerCarga';
          msjFormDir.appendChild(spin);
        }
        const sp = document.createElement('span');
        sp.textContent = txt;
        msjFormDir.appendChild(sp);
      }

      function pintarSelectorDirForm() {
        const manual = modoDirForm === 'manual';
        const editable = manual && !armandoDirForm;
        cuerpoArmadorForm.classList.toggle('abierto', manual && armandoDirForm);
        btnManualForm.classList.toggle('activo', manual);
        btnUbicForm.classList.toggle('activo', modoDirForm === 'ubi');
        dirFinalForm.readOnly = !editable;

        if (!manual) {
          dirFinalForm.placeholder = 'Elige "Mi Ubicación" o "Quiero armarla"';
        } else if (armandoDirForm) {
          dirFinalForm.placeholder = 'Toca para escribirla';
        } else {
          dirFinalForm.placeholder = 'Escribe tu dirección. Ej: Calle 152 #16-93';
        }

        campoFormDir.classList.toggle('escribiendo', editable);
        campoFormDir.classList.toggle('tocable', manual && armandoDirForm);
        if (!editable) listaFormDir.innerHTML = '';
        const dir = dirFinalForm.value.trim();
        btnValidarForm.classList.toggle('visible', manual && dir.length >= 5);

        if (!dirFinalForm.value.trim()) dirFormValidadaOk = false;
        actualizarBotonLimpiarForm();
      }

      function actualizarDirFinalForm() {
        const via = $('tipoViaForm').value, num1 = $('numeroViaForm').value, letra = $('letraViaForm').value;
        const bis = $('chkBisForm').checked, sur = $('chkSurForm').checked;
        const num2 = $('numeroPlaca1Form').value, letraPlaca1 = $('letraPlaca1Form').value;
        const num3 = $('numeroPlaca2Form').value, este = $('chkEsteForm').checked;

        let principal = via;
        if (num1) principal += ' ' + num1;
        if (letra) principal += ' ' + letra;
        if (bis) principal += ' Bis';
        if (sur) principal += ' Sur';

        let placa = '';
        if (num2 || num3) {
          placa = ' #' + (num2 || '0') + (letraPlaca1 || '') + '-' + (num3 || '00');
          if (este) placa += ' Este';
        }

        dirFinalForm.value = (principal + placa).trim();
        pintarSelectorDirForm();
      }

      function aplicarPartesForm(p) {
        $('tipoViaForm').value = p.via;
        $('numeroViaForm').value = p.num1;
        $('letraViaForm').value = p.letra || '';
        $('chkBisForm').checked = !!p.bis;
        $('chkSurForm').checked = !!p.sur;
        $('numeroPlaca1Form').value = p.num2;
        $('letraPlaca1Form').value = p.letra2 || '';
        $('numeroPlaca2Form').value = p.num3;
        $('chkEsteForm').checked = !!p.este;
        actualizarDirFinalForm();
      }

      function ejecutarValidacionDirForm() {
        const direccion = dirFinalForm.value.trim();
        if (direccion.length < 5) return;
        const mio = ++seqDirForm;
        listaFormDir.innerHTML = '';
        btnValidarForm.disabled = true;
        btnValidarForm.textContent = 'Validando...';
        mensajeDirForm('Verificando cobertura en el mapa...', '', true);

        llamarAppsScript('verificar', { direccion: direccion })
          .then(function (res) {
            btnValidarForm.disabled = false;
            btnValidarForm.textContent = 'Validar';
            if (mio !== seqDirForm) return;

            if (res && res.ok) {
  mensajeDirForm('', '', false);
  dirFormValidadaOk = true;
  actualizarBotonLimpiarForm();
  if (res.destino) pintarMiniMapaForm(res.destino);
  window.PedidoDireccionStore.guardarDesdeMapa(direccion, res);
  mostrarErrorForm('');
} else {
              if (res && res.destino) pintarMiniMapaForm(res.destino);
              mensajeDirForm((res && res.msj) || 'Dirección fuera de cobertura.', 'error', false);
            }
          })
          .catch(function () {
            btnValidarForm.disabled = false;
            btnValidarForm.textContent = 'Validar';
            if (mio !== seqDirForm) return;
            mensajeDirForm('Error de conexión al validar.', 'error', false);
          });
      }

      btnValidarForm.addEventListener('click', ejecutarValidacionDirForm);

      btnLimpiarForm.addEventListener('click', function (e) {
  e.stopPropagation();
  clearTimeout(tempBusqForm);
  dirFinalForm.value = '';
  limpiarEnsambladorForm();
  dirFormValidadaOk = false;
  modoDirForm = null;
  armandoDirForm = false;
  miniMapaEl.classList.remove('visible');
  window.PedidoDireccionStore.limpiar();
  mensajeDirForm('', '', false);
  pintarSelectorDirForm();
});

      btnUbicForm.addEventListener('click', function () {
        clearTimeout(tempBusqForm);
        modoDirForm = 'ubi'; armandoDirForm = false; pintarSelectorDirForm();
        if (!navigator.geolocation) {
          mensajeDirForm('Tu navegador no permite usar la ubicación.', 'error', false);
          return;
        }
        mensajeDirForm('Buscando tu ubicación...', '', true);
        const mio = ++seqDirForm;
        navigator.geolocation.getCurrentPosition(function (pos) {
          if (mio !== seqDirForm || modoDirForm !== 'ubi') return;
          llamarAppsScript('ubicacion', { lat: pos.coords.latitude, lng: pos.coords.longitude })
            .then(function (r) {
              if (mio !== seqDirForm || modoDirForm !== 'ubi') return;
              if (r && r.ok) {
                aplicarPartesForm(r.partes);
                dirFinalForm.value = r.texto;
                pintarMiniMapaForm({ lat: r.lat, lng: r.lng });
                mensajeDirForm('Validando cobertura...', '', true);
                llamarAppsScript('verificar', { direccion: r.texto })
                  .then(function (res) {
                    if (res && res.ok) {
  mensajeDirForm('', '', false);
  dirFormValidadaOk = true;
  actualizarBotonLimpiarForm();
  window.PedidoDireccionStore.guardarDesdeMapa(r.texto, res);
  mostrarErrorForm('');
} else {
                      mensajeDirForm((res && res.msj) || 'Tu ubicación está fuera de cobertura.', 'error', false);
                    }
                  })
                  .catch(function () {});
              } else {
                if (r && r.lat) pintarMiniMapaForm({ lat: r.lat, lng: r.lng });
                mensajeDirForm((r && r.msj) || 'No pudimos leer tu dirección exacta.', 'error', false);
              }
            })
            .catch(function () {
              if (mio === seqDirForm) mensajeDirForm('Error de conexión al consultar ubicación.', 'error', false);
            });
        }, function () {
          if (mio === seqDirForm) mensajeDirForm('Activa los permisos de ubicación o usa "Quiero armarla".', 'error', false);
        }, { enableHighAccuracy: true, timeout: 15000 });
      });

      btnManualForm.addEventListener('click', function () {
        if (modoDirForm === 'manual') {
          modoDirForm = null; armandoDirForm = false; pintarSelectorDirForm(); mensajeDirForm('');
          return;
        }
        modoDirForm = 'manual'; armandoDirForm = true; pintarSelectorDirForm(); mensajeDirForm('');
      });

      dirFinalForm.addEventListener('click', function () {
        if (modoDirForm !== 'manual') return;
        if (armandoDirForm) {
          armandoDirForm = false; pintarSelectorDirForm(); mensajeDirForm(''); dirFinalForm.focus();
        } else if (!dirFinalForm.value.trim()) {
          armandoDirForm = true; pintarSelectorDirForm(); mensajeDirForm('');
        }
      });

      dirFinalForm.addEventListener('input', function () {
        if (modoDirForm !== 'manual' || armandoDirForm) return;
        pintarSelectorDirForm();
        clearTimeout(tempBusqForm);
        tempBusqForm = setTimeout(function () {
          const q = dirFinalForm.value.trim();
          const mio = ++seqDirForm;
          if (q.length < 5) { listaFormDir.innerHTML = ''; mensajeDirForm(''); return; }
          mensajeDirForm('Buscando sugerencias...', '', true);
          llamarAppsScript('buscar', { q: q })
            .then(function (r) {
              if (mio !== seqDirForm || modoDirForm !== 'manual' || armandoDirForm) return;
              listaFormDir.innerHTML = '';
              if (r && r.resultados && r.resultados.length) {
                mensajeDirForm('Elige una sugerencia o presiona Validar:', '', false);
                r.resultados.forEach(function (d) {
                  const b = document.createElement('button');
                  b.type = 'button'; b.className = 'itemDir'; b.textContent = d.texto;
                  if (d.barrio) {
                    const s = document.createElement('small');
                    s.textContent = d.barrio;
                    b.appendChild(s);
                  }
                  b.addEventListener('click', function () {
                    aplicarPartesForm(d.partes);
                    armandoDirForm = true; pintarSelectorDirForm();
                    mensajeDirForm('Presiona "Validar" para guardar tu dirección.', '', false);
                  });
                  listaFormDir.appendChild(b);
                });
              } else {
                mensajeDirForm('Presiona "Validar" para guardar tu dirección.', '', false);
              }
            })
            .catch(function () {});
        }, 850);
      });

      ['tipoViaForm', 'letraViaForm', 'letraPlaca1Form', 'numeroPlaca2Form', 'chkBisForm', 'chkSurForm', 'chkEsteForm'].forEach(function (id) {
        $(id).addEventListener('change', actualizarDirFinalForm);
      });
      ['numeroViaForm', 'numeroPlaca1Form'].forEach(function (id) {
        $(id).addEventListener('input', actualizarDirFinalForm);
      });

      inpNumDoc.addEventListener('input', function () {
        inpNumDoc.value = formatearDocumentoMiles(inpNumDoc.value);
      });
      inpCelular.addEventListener('input', function () {
        inpCelular.value = formatearCelularColombia(inpCelular.value);
      });

      function cambiarPaso(paso) {
        pasoActual = paso;
        const esPaso1 = paso === 1;
        pasoRevision.style.display = esPaso1 ? 'flex' : 'none';
        pasoFormulario.style.display = esPaso1 ? 'none' : 'flex';
        footerPaso1.style.display = esPaso1 ? 'grid' : 'none';
        footerPaso2.style.display = esPaso1 ? 'none' : 'flex';

        if (esPaso1) {
          tituloSheet.textContent = 'Tu lista de pedido';
          subtituloSheet.textContent = 'Revisa los artículos seleccionados';
        } else {
          tituloSheet.textContent = 'Datos para tu entrega';
          subtituloSheet.textContent = 'Completa tus datos para enviar el pedido';
          sincronizarDireccion();
          mostrarErrorForm('');
        }
        bodyScroll.scrollTop = 0;
      }
      function calcularSubtotalLista() {
        const items = window.CatalogoApp ? window.CatalogoApp.obtenerItemsLista() : [];
        let s = 0;
        items.forEach(function (it) { s += it.precioUnitario * it.cantidad; });
        return s;
      }

      // Devuelve true si el pedido cumple el mínimo de Bogotá (usa 50000 si no llega desde el servidor)
      function actualizarMinimoPedido() {
        const minimoCfg = Number(CONFIG_INICIAL.minimoBogota);
        const minimo = (isFinite(minimoCfg) && minimoCfg > 0) ? minimoCfg : 50000;
        const falta = minimo - calcularSubtotalLista();
        const noCumple = minimo > 0 && falta > 0;

        btnIniciarPedido.disabled = noCumple;
        btnIniciarPedido.classList.toggle('esAgotado', noCumple);

        if (noCumple) {
          avisoMinimo.textContent =
            'El pedido mínimo para Bogotá es ' + formatearPesos(minimo) +
            '. Te faltan ' + formatearPesos(Math.ceil(falta)) +
            ' en productos para poder iniciar tu pedido.';
          avisoMinimo.classList.add('visible');
        } else {
          avisoMinimo.textContent = '';
          avisoMinimo.classList.remove('visible');
        }
        return !noCumple;
      }

      function renderizarResumenes() {
        
        const items = window.CatalogoApp ? window.CatalogoApp.obtenerItemsLista() : [];
        let subtotal = 0;
        items.forEach(function (it) { subtotal += it.precioUnitario * it.cantidad; });

        const dirObj = window.PedidoDireccionStore.obtener();
        const costoDomicilio = dirObj ? dirObj.domicilio : (Number(CONFIG_INICIAL.tarifaDefecto) || 12000);
        const etiquetaDom = dirObj ? ('Domicilio (' + escHtml(dirObj.zona) + ')') : 'Domicilio Bogotá (ref.)';
        const totalConDom = subtotal + costoDomicilio;
        actualizarMinimoPedido();

        resumenPaso1.innerHTML =
          '<div class="filaResumen"><span>Subtotal productos (aprox.)</span><strong>' + escHtml(formatearPesos(subtotal)) + '</strong></div>' +
          '<div class="filaResumen"><span>' + etiquetaDom + '</span><strong>' + escHtml(formatearPesos(costoDomicilio)) + '</strong></div>' +
          '<div class="filaResumen totalFinal"><span>Total aprox.</span><span>~' + escHtml(formatearPesos(totalConDom)) + ' aprox.</span></div>';

        resumenPaso2.innerHTML =
          '<div class="filaResumen"><span>Productos (' + items.length + ')</span><strong>' + escHtml(formatearPesos(subtotal)) + '</strong></div>' +
          '<div class="filaResumen"><span>' + etiquetaDom + '</span><strong>' + escHtml(formatearPesos(costoDomicilio)) + '</strong></div>' +
          '<div class="filaResumen totalFinal"><span>Total aprox.</span><span>~' + escHtml(formatearPesos(totalConDom)) + ' aprox.</span></div>';
      }

      function renderizarItems() {
        const items = window.CatalogoApp ? window.CatalogoApp.obtenerItemsLista() : [];
        contItems.innerHTML = '';

        if (!items.length) {
          window.PedidoModalApp.cerrar();
          return;
        }

        items.forEach(function (it) {
          const fila = document.createElement('div');
          fila.className = 'itemListaModal';
          const detalleUnidad = it.unidad === 'kg'
            ? (it.pesoEst > 0
                ? (it.cantidad + (it.cantidad === 1 ? ' unidad' : ' unidades') + ' · ~' + formatearKg(it.pesoEst) + ' kg c/u (' + it.rangoPeso + ') · ' + formatearPesos(it.precioKg) + '/kg')
                : (it.cantidad + ' kg · ' + formatearPesos(it.precioUnitario) + '/kg'))
            : (it.cantidad + ' ' + (it.presentacion || 'paq.') + ' · ' + formatearPesos(it.precioUnitario) + ' c/u');

          fila.innerHTML =
            '<div class="itemListaInfo">' +
              '<span class="itemListaNombre">' + escHtml(it.nombre) + '</span>' +
              '<span class="itemListaDetalle">' + escHtml(detalleUnidad) + '</span>' +
              '<span class="itemListaSubtotal">~' + escHtml(formatearPesos(it.precioUnitario * it.cantidad)) + '</span>' +
            '</div>' +
            '<div class="itemListaControles">' +
              '<div class="stepperCantidad">' +
                '<button type="button" class="btnStep" data-accion="restar" aria-label="Restar">−</button>' +
                '<span class="numStep">' + escHtml(it.cantidad) + '</span>' +
                '<button type="button" class="btnStep" data-accion="sumar" aria-label="Sumar">+</button>' +
              '</div>' +
              '<button type="button" class="btnEliminarItem" data-accion="eliminar" aria-label="Eliminar">' +
                '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/></svg>' +
              '</button>' +
            '</div>';

          fila.querySelector('[data-accion="restar"]').addEventListener('click', function () {
            window.CatalogoApp.cambiarCantidadItem(it.key, -1);
            renderizarItems();
          });
          fila.querySelector('[data-accion="sumar"]').addEventListener('click', function () {
            window.CatalogoApp.cambiarCantidadItem(it.key, 1);
            renderizarItems();
          });
          fila.querySelector('[data-accion="eliminar"]').addEventListener('click', function () {
            window.CatalogoApp.eliminarItemLista(it.key);
            renderizarItems();
          });

          contItems.appendChild(fila);
        });

        renderizarResumenes();
      }

      function abrir(pasoInicial) {
        const items = window.CatalogoApp ? window.CatalogoApp.obtenerItemsLista() : [];
        if (!items.length) return;
        renderizarItems();
        cambiarPaso(pasoInicial || 1);
        overlay.classList.add('abierto');
      }

      function cerrar() {
        overlay.classList.remove('abierto');
      }

      $('btnPedirMasInfoLista').addEventListener('click', function () {
        const items = window.CatalogoApp ? window.CatalogoApp.obtenerItemsLista() : [];
        const lineasItems = items.map(function (it) {
          const descCant = it.unidad === 'kg'
            ? (it.pesoEst > 0 ? (it.cantidad + ' und., peso aprox. ' + it.rangoPeso) : (it.cantidad + ' kg'))
            : (it.cantidad + ' ' + (it.presentacion || 'und.'));
          return '- ' + it.nombre + ' (' + descCant + ')';
        }).join('\n');

        const msg =
          'Hola, estuve mirando su catálogo y quisiera solicitar más información sobre los siguientes productos:\n' +
          lineasItems;

        const url = WhatsAppOrigenApp.getUrlConTexto(msg);
        if (url && url !== '#') window.open(url, '_blank', 'noopener,noreferrer');
      });

      $('btnIniciarPedidoLista').addEventListener('click', function () {
        if (!actualizarMinimoPedido()) return;
        cambiarPaso(2);
      });
      $('btnVolverRevisionLista').addEventListener('click', function () {
        cambiarPaso(1);
      });

      $('btnConfirmarEnviarWa').addEventListener('click', function () {
        mostrarErrorForm('');
        const items = window.CatalogoApp ? window.CatalogoApp.obtenerItemsLista() : [];
        if (!items.length) {
          mostrarErrorForm('Tu lista de pedido está vacía.');
          return;
        }

        const nombreRaw = inpNombre.value.trim();
        const palabrasNombre = nombreRaw.replace(/\s+/g, ' ').split(' ').filter(Boolean);
        if (palabrasNombre.length < 2) {
          mostrarErrorForm('Por favor ingresa tu nombre y apellido.');
          inpNombre.focus();
          return;
        }

        const tipoDoc = selTipoDoc.value;
        const docDigitos = inpNumDoc.value.replace(/[^\d]/g, '');
        if (docDigitos.length < 5) {
          mostrarErrorForm('Por favor ingresa un número de documento válido.');
          inpNumDoc.focus();
          return;
        }

        let celDigitos = inpCelular.value.replace(/[^\d]/g, '');
        if (celDigitos.length === 12 && celDigitos.indexOf('57') === 0) celDigitos = celDigitos.slice(2);
        if (celDigitos.length !== 10 || celDigitos.charAt(0) !== '3') {
          mostrarErrorForm('Ingresa un número celular válido de Colombia (10 dígitos iniciando en 3).');
          inpCelular.focus();
          return;
        }

        const dirObj = window.PedidoDireccionStore.obtener();
        if (!dirObj || !dirObj.direccion) {
          mostrarErrorForm('Debes seleccionar y validar tu dirección en el mapa antes de continuar.');
          return;
        }

        const complementoRaw = inpComplemento.value.trim();
        if (complementoRaw.length < 2) {
          mostrarErrorForm('Ingresa al menos un dato complementario del domicilio (ej: Apto. 101, Torre 2, Casa 5).');
          inpComplemento.focus();
          return;
        }

        let subtotal = 0;
        const lineasProductos = items.map(function (it) {
          const sub = it.precioUnitario * it.cantidad;
          subtotal += sub;
          const descCant = it.unidad === 'kg'
            ? (it.pesoEst > 0
                ? (it.cantidad + ' ' + it.nombre + ' (peso aprox. ' + it.rangoPeso + ', a ' + formatearPesos(it.precioKg) + '/kg)')
                : (it.cantidad + ' kg ' + it.nombre))
            : (it.cantidad + ' ' + it.nombre + (it.presentacion ? ' (' + it.presentacion + ')' : ''));
          return '- ' + descCant + ' = ~' + formatearPesos(sub);
        });

        const costoDomicilio = Number(dirObj.domicilio) || Number(CONFIG_INICIAL.tarifaDefecto) || 12000;
        const etiquetaDom = dirObj.zona
          ? ('Domicilio ' + dirObj.zona)
          : 'Domicilio Bogotá';
        lineasProductos.push('- ' + etiquetaDom + ' = ' + formatearPesos(costoDomicilio));

        const totalAprox = subtotal + costoDomicilio;

        const nombreCortoMayus = extraerNombreYApellido(nombreRaw);
        const docFormateado = tipoDoc + ' ' + formatearDocumentoMiles(docDigitos);
        const celFormateado = formatearCelularColombia(celDigitos);
        const direccionCompletaMayus = (dirObj.direccion + ', ' + complementoRaw).toUpperCase();

        const mensajeFinal =
          'Hola, estuve mirando su catálogo, y quisiera pedir para *lo más pronto*, lo siguiente:\n' +
          lineasProductos.join('\n') + '\n\n' +
          '*Total aprox. = ~' + formatearPesos(totalAprox) + ' aprox.*\n\n' +
          'Mis datos son:\n' +
          nombreCortoMayus + '\n' +
          docFormateado + '\n' +
          celFormateado + '\n' +
          direccionCompletaMayus;

        const urlWa = WhatsAppOrigenApp.getUrlConTexto(mensajeFinal);
        if (!urlWa || urlWa === '#') {
          mostrarErrorForm('No hay una línea de WhatsApp configurada en este momento.');
          return;
        }

        window.open(urlWa, '_blank', 'noopener,noreferrer');
      });

      btnCerrar.addEventListener('click', function () { window.PedidoModalApp.cerrar(); });
      overlay.addEventListener('click', function (e) { if (e.target === overlay) window.PedidoModalApp.cerrar(); });
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && overlay.classList.contains('abierto')) window.PedidoModalApp.cerrar();
      });

            function reiniciarDatosUsuario() {
        inpNombre.value = '';
        selTipoDoc.selectedIndex = 0;
        inpNumDoc.value = '';
        inpCelular.value = '';
        inpComplemento.value = '';
        dirFinalForm.value = '';
        limpiarEnsambladorForm();
        dirFormValidadaOk = false;
        modoDirForm = null;
        armandoDirForm = false;
        window.PedidoDireccionStore.limpiar();
        sincronizarDireccion();
        mostrarErrorForm('');
      }

      pintarSelectorDirForm();

            return {
        abrir: abrir,
        cerrar: cerrar,
        sincronizarDireccion: sincronizarDireccion,
        reiniciarDatosUsuario: reiniciarDatosUsuario
      };
    })();

    // =====================================================================
    //  LÓGICA DE LA VISTA DE CATÁLOGO (LISTA + LISTA DE PEDIDO + VISOR PDF)
    // =====================================================================
    window.CatalogoApp = (function () {
      const marco = $('visorMarco');
      const lista = $('listaHojas');
      const estado = $('estadoVisor');
      const lblZoom = $('lblZoom');
      const lblPaginas = $('lblPaginas');
      const btnOut = $('btnZoomOut');
      const btnIn = $('btnZoomIn');
      const btnReset = $('btnZoomReset');
      const pie = $('accionesPie');

      const bloqueLista = $('bloqueCatalogoLista');
      const bloquePdf = $('bloqueCatalogoPdf');
      const filtrosCatEl = $('filtrosCategorias');
      const listaProdEl = $('listaProductosMarco');
      const inputBuscar = $('inputBuscarProducto');
      const btnLimpiarBusq = $('btnLimpiarBusqueda');

      const barraFlotante = $('barraFlotanteLista');
      const lblConteoLista = $('lblConteoLista');
      const lblTotalBarra = $('lblTotalBarraLista');

      const switchCatEl = $('switchModoCatalogo');
      const thumbCatEl = $('thumbCatalogo');
      const opcionesCat = Array.from(switchCatEl.querySelectorAll('.liquidOpcion'));

      const overlayDetalle = $('overlayDetalleProducto');
      const bodyDetalle = $('bodyDetalleProd');
      const footerDetalle = $('footerDetalleProd');
      const btnCerrarDetalle = $('btnCerrarDetalleProd');
      let productoDetalleActivo = null;
      let rangoSeleccionadoDetalle = null;

      let vistaActualCat = 'lista';
      let productosCargados = false;
      let cargandoProductos = false;
      let datosProductos = { titulo: '', categorias: [], productos: [] };
      let categoriaActiva = 'todas';
      let textoBusqueda = '';

      // key -> { key, id, nombre, presentacion, unidad, precioKg, pesoEst, rangoPeso, precioUnitario, cantidad }
      const listaPedidoMap = new Map();

      let pdfCargado = false;
      let cargandoPdf = false;
      let docPdf = null;
      let zoom = 1;
      const ZOOM_MIN = 1;
      const ZOOM_MAX = 3.2;

      let pellizcando = false;
      let timerNitidezPdf = null;
      let tareaRenderActiva = null;

      function redibujarHojasVisiblesPorZoom() {
        clearTimeout(timerNitidezPdf);
        timerNitidezPdf = setTimeout(function () {
          if (!docPdf) return;
          const esEficiencia = document.documentElement.classList.contains('modo-eficiencia');
          const dpr = Math.min(window.devicePixelRatio || 1, esEficiencia ? 1.5 : 2);
          const topeEscala = esEficiencia ? 2.2 : 3.0;
          const escalaDeseada = Math.min(dpr * zoom, topeEscala);

          const marcoRect = marco.getBoundingClientRect();
          const hojas = lista.querySelectorAll('canvas.hojaPdf');

          hojas.forEach(function (cv) {
            const r = cv._render;
            if (!r) return;

            // Solo redibujar las hojas que están cerca de lo que se ve en pantalla
            const rect = cv.getBoundingClientRect();
            const visible = rect.bottom >= marcoRect.top - 250 && rect.top <= marcoRect.bottom + 250;
            if (!visible) return;

            const escalaActual = Number(cv.dataset.escalaRender || 0);
            if (Math.abs(escalaActual - escalaDeseada) < 0.25) return;

            const vpBase = r.page.getViewport({ scale: 1 });
            const baseW = Number(cv.dataset.baseW) || Math.max(260, marco.clientWidth - 28);
            const escalaAjuste = baseW / vpBase.width;
            const vpNuevo = r.page.getViewport({ scale: escalaAjuste * escalaDeseada });

            // Cancela render previo en esa misma hoja si el usuario volvió a hacer zoom rápido
            if (cv._taskRender && typeof cv._taskRender.cancel === 'function') {
              try { cv._taskRender.cancel(); } catch (e) {}
            }

            // Dibuja en un canvas temporal para que NO parpadee en blanco mientras mejora la nitidez
            const off = document.createElement('canvas');
            off.width = Math.floor(vpNuevo.width);
            off.height = Math.floor(vpNuevo.height);
            const offCtx = off.getContext('2d', { alpha: false });
            offCtx.fillStyle = '#fff';
            offCtx.fillRect(0, 0, off.width, off.height);

            const task = r.page.render({ canvasContext: offCtx, viewport: vpNuevo });
            cv._taskRender = task;

            task.promise.then(function () {
              cv.width = off.width;
              cv.height = off.height;
              const ctx = cv.getContext('2d', { alpha: false });
              ctx.drawImage(off, 0, 0);
              cv.dataset.escalaRender = String(escalaDeseada);
              cv._taskRender = null;
            }).catch(function () {});
          });
        }, 320);
      }
      let distInicial = 0;
      let zoomInicialPellizco = 1;
      let puntoFocalX = 0;
      let puntoFocalY = 0;
      let anclaScrollX = 0;
      let anclaScrollY = 0;

      function actualizarBarraFlotante() {
        let totalUnidades = 0;
        let subtotal = 0;
        listaPedidoMap.forEach(function (it) {
          totalUnidades += it.cantidad;
          subtotal += it.precioUnitario * it.cantidad;
        });

        if (totalUnidades > 0) {
          lblConteoLista.textContent = totalUnidades + (totalUnidades === 1 ? ' artículo en tu lista' : ' artículos en tu lista');
          lblTotalBarra.textContent = 'Subtotal aprox. ~' + formatearPesos(subtotal);
          barraFlotante.classList.add('visible');
        } else {
          barraFlotante.classList.remove('visible');
        }
      }

            function obtenerSubRangosProducto(prod) {
        const rango = prod.precioKg > 0 ? obtenerRangoPrecioProducto(prod, prod.precioKg) : null;
        const paso = obtenerPasoRangoExplicito(prod);
        return (rango && paso > 0) ? construirSubRangosPeso(rango.pesoMin, rango.pesoMax, paso) : [];
      }

      function esSubRangoAgotado(prod, sr) {
        const lista = Array.isArray(prod.rangosAgotados) ? prod.rangosAgotados : [];
        return !!sr && lista.some(function (a) {
          return sr.min >= a.min - 0.001 && sr.max <= a.max + 0.001;
        });
      }

      function claveSubRango(prod, unidad, sr) {
        return prod.id + '__' + unidad + ((sr && sr.max > 0) ? ('__' + sr.min + '_' + sr.max) : '');
      }

      // Tramo que usan la lista y el detalle por defecto (siempre el mismo -> misma cantidad)
      function subRangoPorDefecto(prod) {
        const subs = obtenerSubRangosProducto(prod);
        if (!subs.length) return null;
        for (let i = 0; i < subs.length; i++) {
          if (listaPedidoMap.has(claveSubRango(prod, 'kg', subs[i]))) return subs[i];
        }
        for (let j = subs.length - 1; j >= 0; j--) {
          if (!esSubRangoAgotado(prod, subs[j])) return subs[j];
        }
        return subs[subs.length - 1];
      }

      // Respaldo: si el servidor entrega "Disponible | Agotado: 7-8" sin procesar, se interpreta aquí
      function normalizarRangosAgotados(prod) {
        if (!prod) return;
        if (Array.isArray(prod.rangosAgotados) && prod.rangosAgotados.length) return;
        const txt = String(prod.disponibilidad || '');
        const m = txt.match(/\|\s*agotados?\s*:\s*([^|]*)/i);
        if (!m) return;
        const re = /(\d+(?:[.,]\d+)?)\s*(?:-|–|a)\s*(\d+(?:[.,]\d+)?)/gi;
        const tramos = [];
        let t;
        while ((t = re.exec(m[1])) !== null) {
          const a = parseFloat(t[1].replace(',', '.'));
          const b = parseFloat(t[2].replace(',', '.'));
          if (isFinite(a) && isFinite(b)) tramos.push({ min: Math.min(a, b), max: Math.max(a, b) });
        }
        if (!tramos.length) return;
        prod.rangosAgotados = tramos;
        prod.disponibilidad = txt.replace(m[0], '').trim() || 'Disponible';
        prod.nota = prod.disponibilidad;
        prod.agotado = /agotado|sin\s*stock|no\s*disponible/i.test(prod.disponibilidad);
      }

      function esProductoAgotado(prod) {
        if (!prod) return true;
        if (prod.agotado === true) return true;
        const est = String(prod.disponibilidad || prod.nota || '');
        if (/agotado|sin\s*stock|no\s*disponible/i.test(est)) return true;
        // Si TODOS los tramos están agotados, el producto completo lo está
        if (!(prod.precioPaq > 0)) {
          const subs = obtenerSubRangosProducto(prod);
          if (subs.length > 0 && subs.every(function (sr) { return esSubRangoAgotado(prod, sr); })) return true;
        }
        return false;
      }

      function obtenerRangoPrecioProducto(prod, precioKg) {
        const pKg = Number(precioKg) || Number(prod.precioKg) || 0;
        const pMin = Number(prod.pesoMin) || 0;
        const pMax = Number(prod.pesoMax) || 0;
        if (pKg <= 0 || pMin <= 0 || pMax <= 0) return null;
        return {
          pesoMin: pMin,
          pesoMax: pMax,
          pesoEst: pMax,
          precioMin: Math.round(pKg * pMin),
          precioMax: Math.round(pKg * pMax),
          pesoMinTxt: formatearKg(pMin) + ' kg',
          pesoMaxTxt: formatearKg(pMax) + ' kg'
        };
      }

      function obtenerPasoRangoExplicito(prod) {
        const pasoApi = Number(prod.rango || prod.pasoRango || prod.saltoRango || prod.incremento || 0);
        if (pasoApi > 0) return pasoApi;

        const textoDisp = String(prod.disponibilidad || prod.nota || '');
        const match = textoDisp.match(/rango\s*:\s*([0-9]+(?:[.,][0-9]+)?)/i);
        if (match) {
          const val = Number(match[1].replace(',', '.'));
          if (val > 0) return val;
        }

        return 0;
      }

      function construirSubRangosPeso(pesoMin, pesoMax, pasoExplicito) {
        const min = Number(pesoMin) || 0;
        const max = Number(pesoMax) || 0;
        const paso = Number(pasoExplicito) || 0;

        if (min <= 0 || max <= min || paso <= 0) return [];

        const tramos = [];
        let actual = min;
        while (actual < max - 0.001) {
          const sig = Math.min(max, Math.round((actual + paso) * 100) / 100);
          tramos.push({
            min: Math.round(actual * 100) / 100,
            max: sig
          });
          actual = sig;
        }
        return tramos;
      }

      function crearSliderRangoHtml(rango) {
        if (!rango) return '';
        return (
          '<div class="rangoSliderApple" aria-hidden="true">' +
            '<div class="rangoSliderPista">' +
              '<div class="rangoSliderRelleno"></div>' +
              '<span class="rangoSliderThumb min"></span>' +
              '<span class="rangoSliderThumb max"></span>' +
            '</div>' +
            '<div class="rangoSliderExtremos">' +
              '<div class="rangoExtremoItem">' +
                '<span class="rangoExtremoLbl">Mínimo aprox.</span>' +
                '<span class="rangoExtremoVal">' + escHtml(formatearPesos(rango.precioMin)) + '</span>' +
                '<span class="rangoExtremoPeso">' + escHtml(rango.pesoMinTxt) + '</span>' +
              '</div>' +
              '<div class="rangoExtremoItem der">' +
                '<span class="rangoExtremoLbl">Máximo aprox.</span>' +
                '<span class="rangoExtremoVal">' + escHtml(formatearPesos(rango.precioMax)) + '</span>' +
                '<span class="rangoExtremoPeso">' + escHtml(rango.pesoMaxTxt) + '</span>' +
              '</div>' +
            '</div>' +
          '</div>'
        );
      }

      function productoTieneItemsEnLista(prodId) {
        let encontrado = false;
        listaPedidoMap.forEach(function (it) {
          if (it.id === prodId) encontrado = true;
        });
        return encontrado;
      }

      function agregarALista(prod, unidad, precioUnit, rangoElegidoObj) {
        const tieneSubRango = rangoElegidoObj && rangoElegidoObj.max > 0;
        const sufijoKey = tieneSubRango ? ('__' + rangoElegidoObj.min + '_' + rangoElegidoObj.max) : '';
        const key = prod.id + '__' + unidad + sufijoKey;

        const existente = listaPedidoMap.get(key);

        if (esProductoAgotado(prod)) return;
        if (rangoElegidoObj && esSubRangoAgotado(prod, rangoElegidoObj)) return;
        if (existente) {
          existente.cantidad += 1;
        } else {
          let pesoCalc = 1;
          let rangoTextoFinal = prod.rangoPeso || '';

          if (unidad === 'kg') {
            if (tieneSubRango) {
              pesoCalc = Number(rangoElegidoObj.max);
              rangoTextoFinal = formatearKg(rangoElegidoObj.min) + ' - ' + formatearKg(rangoElegidoObj.max) + ' kg';
            } else {
              const r = obtenerRangoPrecioProducto(prod, precioUnit);
              pesoCalc = r ? r.pesoMax : (Number(prod.pesoMax) || Number(prod.pesoEst) || 1);
            }
          }

          const precioUnitarioCalculado = unidad === 'kg'
            ? Math.round(Number(precioUnit) * pesoCalc)
            : Math.round(Number(precioUnit));

          listaPedidoMap.set(key, {
            key: key,
            id: prod.id,
            nombre: prod.nombre,
            presentacion: prod.presentacion || '',
            unidad: unidad,
            precioKg: unidad === 'kg' ? Number(precioUnit) : 0,
            pesoEst: unidad === 'kg' ? pesoCalc : 0,
            rangoPeso: rangoTextoFinal,
            precioUnitario: precioUnitarioCalculado,
            cantidad: 1
          });
        }

        actualizarBarraFlotante();
        renderizarListaProductos();
        if (productoDetalleActivo && productoDetalleActivo.id === prod.id) {
          renderizarDetalleProducto(productoDetalleActivo);
        }
      }

      function cambiarCantidadItem(key, delta) {
        const it = listaPedidoMap.get(key);
        if (!it) return;
        it.cantidad += delta;
        if (it.cantidad <= 0) {
          listaPedidoMap.delete(key);
        }
        actualizarBarraFlotante();
        renderizarListaProductos();
        if (productoDetalleActivo && key.indexOf(productoDetalleActivo.id + '__') === 0) {
          renderizarDetalleProducto(productoDetalleActivo);
        }
      }

      function eliminarItemLista(key) {
        listaPedidoMap.delete(key);
        actualizarBarraFlotante();
        renderizarListaProductos();
        if (productoDetalleActivo && key.indexOf(productoDetalleActivo.id + '__') === 0) {
          renderizarDetalleProducto(productoDetalleActivo);
        }
      }

      function obtenerItemsLista() {
        return Array.from(listaPedidoMap.values());
      }

      // ===================================================================
      //  MODAL DE DETALLE DEL PRODUCTO (MENÚ SUPERPUESTO ESTILO APPLE)
      // ===================================================================
      function cerrarDetalleProducto() {
        productoDetalleActivo = null;
        rangoSeleccionadoDetalle = null;
        overlayDetalle.classList.remove('abierto');
        if (window.detenerGuiaAsistente) window.detenerGuiaAsistente();
      }

      function renderizarFooterDetalle(prod) {
        const agotado = esProductoAgotado(prod);
        footerDetalle.innerHTML = '';

        const opcionesUnidad = [];
        if (prod.precioPaq > 0) {
          opcionesUnidad.push({ unidad: 'paq', label: 'Paquete / Und.', precio: prod.precioPaq });
        }
        if (prod.precioKg > 0) {
          opcionesUnidad.push({
            unidad: 'kg',
            label: 'Por Kilogramo (' + formatearPesos(prod.precioKg) + '/kg)',
            precio: prod.precioKg
          });
        }

        if (opcionesUnidad.length === 1) {
          const op = opcionesUnidad[0];
          const tieneSub = op.unidad === 'kg' && rangoSeleccionadoDetalle && rangoSeleccionadoDetalle.max > 0;
          const sufijoKey = tieneSub ? ('__' + rangoSeleccionadoDetalle.min + '_' + rangoSeleccionadoDetalle.max) : '';
          const key = prod.id + '__' + op.unidad + sufijoKey;
          const enLista = listaPedidoMap.get(key);

          const filaBtns = document.createElement('div');
          filaBtns.className = 'filaBotonesSheet';

          const btnCerrarSec = document.createElement('button');
          btnCerrarSec.type = 'button';
          btnCerrarSec.className = 'btnSecundarioSheet';
          btnCerrarSec.textContent = 'Cerrar';
          btnCerrarSec.addEventListener('click', cerrarDetalleProducto);
          filaBtns.appendChild(btnCerrarSec);

          if (enLista) {
            const wrapStep = document.createElement('div');
            wrapStep.className = 'stepperCantidad';
            wrapStep.style.justifyContent = 'space-between';
            wrapStep.style.height = '46px';
            wrapStep.style.padding = '4px 8px';
            wrapStep.innerHTML =
              '<button type="button" class="btnStep" style="width:36px; height:36px; font-size:18px;" aria-label="Restar">−</button>' +
              '<span class="numStep" style="font-size:15px;">' + escHtml(enLista.cantidad) + ' en lista</span>' +
              '<button type="button" class="btnStep" style="width:36px; height:36px; font-size:18px;" aria-label="Sumar">+</button>';
            const btns = wrapStep.querySelectorAll('.btnStep');
            btns[0].addEventListener('click', function () { cambiarCantidadItem(key, -1); });
            btns[1].addEventListener('click', function () { cambiarCantidadItem(key, 1); });
            filaBtns.appendChild(wrapStep);
          } else {
            const bloqueado = agotado || (tieneSub && esSubRangoAgotado(prod, rangoSeleccionadoDetalle));
            const btnAddPrim = document.createElement('button');
            btnAddPrim.type = 'button';
            btnAddPrim.className = 'btnPrimarioSheet' + (bloqueado ? ' esAgotado' : '');
            btnAddPrim.style.height = '46px';
            btnAddPrim.textContent = bloqueado ? 'Agotado' : '+ Agregar a la lista';
            btnAddPrim.disabled = bloqueado;
            btnAddPrim.addEventListener('click', function () {
              agregarALista(prod, op.unidad, op.precio, tieneSub ? rangoSeleccionadoDetalle : null);
            });
            filaBtns.appendChild(btnAddPrim);
          }

          footerDetalle.appendChild(filaBtns);
        } else {
          const wrapControles = document.createElement('div');
          wrapControles.className = 'detalleProdControlesWrap';

          opcionesUnidad.forEach(function (op) {
            const tieneSub = op.unidad === 'kg' && rangoSeleccionadoDetalle && rangoSeleccionadoDetalle.max > 0;
            const sufijoKey = tieneSub ? ('__' + rangoSeleccionadoDetalle.min + '_' + rangoSeleccionadoDetalle.max) : '';
            const key = prod.id + '__' + op.unidad + sufijoKey;
            const enLista = listaPedidoMap.get(key);

            const filaOp = document.createElement('div');
            filaOp.className = 'detalleProdAccionFila';

            const precioMostrar = (op.unidad === 'kg' && tieneSub)
              ? Math.round(op.precio * rangoSeleccionadoDetalle.max)
              : op.precio;

            const infoOp = document.createElement('div');
            infoOp.className = 'infoPrecioProd';
            infoOp.innerHTML =
              '<span class="etiquetaPrecio">' + escHtml(op.label) + '</span>' +
              '<span class="valorPrecio">' + (op.unidad === 'kg' && tieneSub ? '~' : '') + escHtml(formatearPesos(precioMostrar)) + '</span>';
            filaOp.appendChild(infoOp);

            if (enLista) {
              const step = document.createElement('div');
              step.className = 'stepperCantidad';
              step.innerHTML =
                '<button type="button" class="btnStep" aria-label="Restar">−</button>' +
                '<span class="numStep">' + escHtml(enLista.cantidad) + '</span>' +
                '<button type="button" class="btnStep" aria-label="Sumar">+</button>';
              const bSt = step.querySelectorAll('.btnStep');
              bSt[0].addEventListener('click', function () { cambiarCantidadItem(key, -1); });
              bSt[1].addEventListener('click', function () { cambiarCantidadItem(key, 1); });
              filaOp.appendChild(step);
            } else {
              const bloqueadoOp = agotado || (tieneSub && esSubRangoAgotado(prod, rangoSeleccionadoDetalle));
              const bAdd = document.createElement('button');
              bAdd.type = 'button';
              bAdd.className = 'btnAgregarProd' + (bloqueadoOp ? ' esAgotado' : '');
              bAdd.textContent = bloqueadoOp ? 'Agotado' : '+ Agregar';
              bAdd.disabled = bloqueadoOp;
              bAdd.addEventListener('click', function () {
                agregarALista(prod, op.unidad, op.precio, tieneSub ? rangoSeleccionadoDetalle : null);
              });
              filaOp.appendChild(bAdd);
            }

            wrapControles.appendChild(filaOp);
          });

          if (wrapControles.children.length > 0) {
            footerDetalle.appendChild(wrapControles);
          }

          const btnCerrarFull = document.createElement('button');
          btnCerrarFull.type = 'button';
          btnCerrarFull.className = 'btnSecundarioSheet';
          btnCerrarFull.style.width = '100%';
          btnCerrarFull.textContent = 'Cerrar';
          btnCerrarFull.addEventListener('click', cerrarDetalleProducto);
          footerDetalle.appendChild(btnCerrarFull);
        }
      }

      function renderizarDetalleProducto(prod) {
        if (!prod) return;
        const agotado = esProductoAgotado(prod);
        const textoEstado = String(prod.disponibilidad || prod.nota || 'Disponible').trim();
        let claseEstado = 'badge-disponible';
        if (agotado) {
          claseEstado = 'badge-agotado';
        } else if (/pedido|encargo|pocas|limitad/i.test(textoEstado)) {
          claseEstado = 'badge-pedido';
        }

        const modalContenedor = bodyDetalle.closest('.modalSheetPedido');
        if (modalContenedor) {
          modalContenedor.classList.add('modalDetalleHero');
        }

        const urlImg = imgTam(escUrl(prod.imagen), 900);
        const rangoPrecio = prod.precioKg > 0 ? obtenerRangoPrecioProducto(prod, prod.precioKg) : null;
                const subRangos = obtenerSubRangosProducto(prod);

        if (subRangos.length > 0) {
          if (!rangoSeleccionadoDetalle) {
            rangoSeleccionadoDetalle = subRangoPorDefecto(prod);
          }
        } else {
          rangoSeleccionadoDetalle = null;
        }

        let htmlBody = '<div class="detalleProdHero">';
        htmlBody += '<button type="button" class="btnCerrarFlotanteHero" id="btnCerrarHeroDetalle" aria-label="Cerrar">' +
  '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M18 6L6 18M6 6l12 12"/>' +
  '</svg>' +
'</button>';

        if (urlImg) {
          htmlBody +=
            '<div class="detalleProdImgWrap">' +
              '<img src="' + escHtml(urlImg) + '" alt="' + escHtml(prod.nombre) + '" referrerpolicy="no-referrer" onerror="this.parentElement.remove()">' +
            '</div>';
        }

        htmlBody += '<div class="detalleContenidoAbajo"' + (!urlImg ? ' style="padding-top:46px;"' : '') + '>';
        htmlBody += '<h3 class="detalleTituloAbajo">' + escHtml(prod.nombre) + '</h3>';
        htmlBody += '<div class="detalleSubCat">' + escHtml(prod.categoria || 'Producto') + '</div>';

        htmlBody += '<div class="detalleProdBadges">';
        if (textoEstado) {
          htmlBody += '<span class="badge-estado ' + claseEstado + '">' + escHtml(textoEstado) + '</span>';
        }
        if (prod.presentacion) {
          htmlBody += '<span class="badgePresentacion">' + escHtml(prod.presentacion) + '</span>';
        }
        htmlBody += '</div>';

        if (prod.descripcion) {
          htmlBody += '<p class="detalleProdDesc">' + escHtml(prod.descripcion) + '</p>';
        }

        htmlBody += '<div class="detalleProdCardInfo">';
        if (prod.precioKg > 0) {
          htmlBody +=
            '<div class="detalleProdFilaDato">' +
              '<span>Precio por kilogramo</span>' +
              '<strong>' + escHtml(formatearPesos(prod.precioKg)) + ' / kg</strong>' +
            '</div>';
        }
        if (prod.precioPaq > 0) {
          htmlBody +=
            '<div class="detalleProdFilaDato">' +
              '<span>Precio por paquete / und.</span>' +
              '<strong>' + escHtml(formatearPesos(prod.precioPaq)) + '</strong>' +
            '</div>';
        }
        if (prod.rangoPeso) {
          htmlBody +=
            '<div class="detalleProdFilaDato">' +
              '<span>Rango de peso aproximado</span>' +
              '<strong>' + escHtml(prod.rangoPeso) + '</strong>' +
            '</div>';
        }

                if (subRangos.length > 1 && rangoSeleccionadoDetalle) {
          const idxInicial = Math.max(0, subRangos.findIndex(function (sr) {
            return sr.min === rangoSeleccionadoDetalle.min && sr.max === rangoSeleccionadoDetalle.max;
          }));
          const precioSubInicial = Math.round(prod.precioKg * rangoSeleccionadoDetalle.max);
          const tramoAgot = esSubRangoAgotado(prod, rangoSeleccionadoDetalle);
          const hayAgotados = subRangos.some(function (sr) { return esSubRangoAgotado(prod, sr); });
          const marcasHtml = subRangos.map(function (sr, i) {
            return '<span class="marcaRango' + (esSubRangoAgotado(prod, sr) ? ' agotada' : '') + (i === idxInicial ? ' activa' : '') +
              '" style="--p:' + (i / (subRangos.length - 1)) + '"></span>';
          }).join('');

          htmlBody += '<div class="detalleProdSeparador"></div>';
          htmlBody +=
            '<div class="selectorRangoBox">' +
              '<div class="selectorRangoHeader">' +
                '<span class="etiquetaPrecio">Elige el tamaño aproximado</span>' +
                '<span class="selectorRangoBadge' + (tramoAgot ? ' agotado' : '') + '" id="lblTramoPesoDetalle">' +
                  escHtml(formatearKg(rangoSeleccionadoDetalle.min) + ' - ' + formatearKg(rangoSeleccionadoDetalle.max) + ' kg') +
                '</span>' +
              '</div>' +
              '<input type="range" id="sliderSubRangoDetalle" class="inputSliderRango' + (tramoAgot ? ' agotado' : '') + '" min="0" max="' + (subRangos.length - 1) + '" step="1" value="' + idxInicial + '">' +
              '<div class="marcasRango" aria-hidden="true">' + marcasHtml + '</div>' +
              (hayAgotados ? '<div class="notaRangoAgotado"><i></i>Rojo = agotado</div>' : '') +
              '<div class="selectorRangoPie">' +
                '<span>Valor estimado por unidad</span>' +
                '<strong id="lblPrecioTramoDetalle" class="' + (tramoAgot ? 'agotadoTxt' : '') + '">' +
                  (tramoAgot ? 'Agotado' : '~' + escHtml(formatearPesos(precioSubInicial))) + '</strong>' +
              '</div>' +
            '</div>';
        } else if (rangoPrecio) {
          htmlBody += '<div class="detalleProdSeparador"></div>';
          htmlBody +=
            '<div>' +
              '<span class="etiquetaPrecio" style="display:block; margin-bottom:4px;">Rango de precio estimado por unidad</span>' +
              crearSliderRangoHtml(rangoPrecio) +
            '</div>';
        }

        htmlBody += '</div>';
        htmlBody += '</div>';
        htmlBody += '</div>';

        bodyDetalle.innerHTML = htmlBody;

        const btnCerrarHero = $('btnCerrarHeroDetalle');
        if (btnCerrarHero) {
          btnCerrarHero.addEventListener('click', cerrarDetalleProducto);
        }

        const sliderEl = $('sliderSubRangoDetalle');
if (sliderEl && subRangos.length > 1) {
  let idxPrevio = Number(sliderEl.value) || 0;
  let precioPrevio = Math.round(prod.precioKg * rangoSeleccionadoDetalle.max);
  const marcas = bodyDetalle.querySelectorAll('.marcaRango');

  sliderEl.addEventListener('input', function () {
    const idx = Math.max(0, Math.min(subRangos.length - 1, Number(sliderEl.value) || 0));
    if (idx === idxPrevio) return;          // solo reacciona cuando cambia de tramo
    idxPrevio = idx;

    rangoSeleccionadoDetalle = subRangos[idx];
    const sold = esSubRangoAgotado(prod, rangoSeleccionadoDetalle);
    const lblTramo = $('lblTramoPesoDetalle');
    const lblPrecio = $('lblPrecioTramoDetalle');
    const precioNuevo = Math.round(prod.precioKg * rangoSeleccionadoDetalle.max);

    if (lblTramo) {
      lblTramo.textContent = formatearKg(rangoSeleccionadoDetalle.min) + ' - ' + formatearKg(rangoSeleccionadoDetalle.max) + ' kg';
      lblTramo.classList.toggle('agotado', sold);
      if (window.pulsoSuave) pulsoSuave(lblTramo);
    }
    if (lblPrecio) {
      if (sold) {
        if (lblPrecio._rafPrecio) cancelAnimationFrame(lblPrecio._rafPrecio);
        lblPrecio.textContent = 'Agotado';
      } else if (window.animarPrecio) {
        animarPrecio(lblPrecio, precioPrevio, precioNuevo, function (n) { return '~' + formatearPesos(n); });
      } else {
        lblPrecio.textContent = '~' + formatearPesos(precioNuevo);
      }
      lblPrecio.classList.toggle('agotadoTxt', sold);
    }
    precioPrevio = precioNuevo;

    sliderEl.classList.toggle('agotado', sold);
    for (let i = 0; i < marcas.length; i++) marcas[i].classList.toggle('activa', i === idx);
    renderizarFooterDetalle(prod);

    if (window.vibrarPaso) vibrarPaso(idx, subRangos.length - 1, sold);
  });
}

        renderizarFooterDetalle(prod);
      }

      function abrirDetalleProducto(prod) {
        if (!prod) return;
        productoDetalleActivo = prod;
        rangoSeleccionadoDetalle = null;
        renderizarDetalleProducto(prod);
        overlayDetalle.classList.add('abierto');
      }

      btnCerrarDetalle.addEventListener('click', cerrarDetalleProducto);
      overlayDetalle.addEventListener('click', function (e) {
        if (e.target === overlayDetalle) cerrarDetalleProducto();
      });
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && overlayDetalle.classList.contains('abierto')) {
          cerrarDetalleProducto();
        }
      });

      function normalizarTexto(str) {
        return String(str || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      }
      /* ===== BÚSQUEDA TIPO GOOGLE ===== */
const indiceBusqueda = new WeakMap();

function tokensBusqueda(q) {
  return normalizarTexto(q).split(/[^a-z0-9]+/).filter(Boolean);
}

function claveConsulta() {
  return tokensBusqueda(textoBusqueda).join(' ');
}

// "pechugas" -> también prueba "pechuga"; "limones" -> también "limon"
function formasToken(t) {
  const formas = [t];
  if (t.length > 3) {
    if (/es$/.test(t)) formas.push(t.slice(0, -2));
    if (/s$/.test(t)) formas.push(t.slice(0, -1));
  }
  return formas;
}

// 3 = palabra exacta, 2 = empieza con lo escrito, 1 = aparece dentro, 0 = no coincide
function puntajeToken(t, palabras, texto) {
  const formas = formasToken(t);
  let mejor = 0;
  for (let i = 0; i < formas.length; i++) {
    const f = formas[i];
    for (let j = 0; j < palabras.length; j++) {
      const w = palabras[j];
      if (w === f) return 3;
      if (w.indexOf(f) === 0 && mejor < 2) mejor = 2;
    }
    if (mejor < 1 && texto.indexOf(f) !== -1) mejor = 1;
  }
  return mejor;
}

// Todas las palabras escritas deben coincidir (en cualquier orden).
// Las coincidencias en el nombre valen el triple.
function puntajeBusqueda(p, tokens) {
  let idx = indiceBusqueda.get(p);
  if (!idx) {
    const nombre = normalizarTexto(p.nombre);
    const resto = normalizarTexto([p.categoria, p.presentacion, p.nota, p.descripcion].filter(Boolean).join(' '));
    const palabrasN = nombre.split(/[^a-z0-9]+/).filter(Boolean);
    idx = {
      nombre: nombre,
      frase: palabrasN.join(' '),
      palabrasN: palabrasN,
      resto: resto,
      palabrasR: resto.split(/[^a-z0-9]+/).filter(Boolean)
    };
    indiceBusqueda.set(p, idx);
  }
  let total = 0;
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    const s = Math.max(puntajeToken(t, idx.palabrasN, idx.nombre) * 3, puntajeToken(t, idx.palabrasR, idx.resto));
    if (!s) return 0;
    total += s;
  }
  // Bonos por parecerse al nombre completo (como hace Google con el título)
  const q = tokens.join(' ');
  if (idx.frase === q) total += 100;                       // el nombre es exactamente lo escrito
  else if (idx.frase.indexOf(q) === 0) total += 40;        // el nombre empieza con lo escrito
  else if (idx.frase.indexOf(q) !== -1) total += 20;       // el nombre contiene la frase seguida
  // Desempate: a igual puntaje, el nombre más corto va primero
  return total + 1 / (1 + idx.palabrasN.length);
}
/* ===== FIN BÚSQUEDA TIPO GOOGLE ===== */
      function renderizarChipsCategorias() {
        filtrosCatEl.innerHTML = '';
        const total = datosProductos.productos.length;
        if (!total) return;

        const btnTodas = document.createElement('button');
        btnTodas.type = 'button';
        btnTodas.className = 'chipCategoria' + (categoriaActiva === 'todas' ? ' activa' : '');
        btnTodas.innerHTML = '<span>Todos</span><span class="conteoCat">' + total + '</span>';
        btnTodas.addEventListener('click', function () {
          categoriaActiva = 'todas';
          renderizarChipsCategorias();
          renderizarListaProductos();
        });
        filtrosCatEl.appendChild(btnTodas);

        datosProductos.categorias.forEach(function (cat) {
          const conteo = datosProductos.productos.filter(function (p) { return p.categoria === cat.nombre; }).length;
          if (!conteo) return;
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'chipCategoria' + (categoriaActiva === cat.nombre ? ' activa' : '');
          btn.innerHTML = '<span>' + escHtml(cat.nombre) + '</span><span class="conteoCat">' + conteo + '</span>';
          btn.addEventListener('click', function () {
            categoriaActiva = cat.nombre;
            renderizarChipsCategorias();
            renderizarListaProductos();
          });
          filtrosCatEl.appendChild(btn);
        });
      }

      function renderizarListaProductos() {
        listaProdEl.innerHTML = '';
        const qNorm = normalizarTexto(textoBusqueda.trim());

        const tokensQ = tokensBusqueda(textoBusqueda);
let filtrados = datosProductos.productos.filter(function (p) {
  return categoriaActiva === 'todas' || p.categoria === categoriaActiva;
});
if (tokensQ.length) {
  filtrados = filtrados
    .map(function (p) { return { p: p, s: puntajeBusqueda(p, tokensQ) }; })
    .filter(function (x) { return x.s > 0; })
    .sort(function (a, b) { return b.s - a.s; })
    .map(function (x) { return x.p; });
}

        if (!filtrados.length) {
          listaProdEl.innerHTML = '<div class="estadoVisor"><span>' +
  (textoBusqueda.trim()
    ? 'No encontramos resultados para “' + escHtml(textoBusqueda.trim()) + '”.'
    : 'No hay productos en esta categoría.') +
  '</span></div>';
          return;
        }

        const gruposMap = new Map();
        filtrados.forEach(function (p) {
          if (!gruposMap.has(p.categoria)) gruposMap.set(p.categoria, []);
          gruposMap.get(p.categoria).push(p);
        });

        gruposMap.forEach(function (items, nombreCat) {
          const bloqueGrupo = document.createElement('div');
          bloqueGrupo.className = 'grupoCategoriaProd';

          const tituloCat = document.createElement('div');
          tituloCat.className = 'tituloGrupoCat';
          tituloCat.innerHTML = '<span>' + escHtml(nombreCat) + '</span><span>' + items.length + (items.length === 1 ? ' producto' : ' productos') + '</span>';
          bloqueGrupo.appendChild(tituloCat);

          items.forEach(function (prod) {
            const agotado = esProductoAgotado(prod);
            const tieneEnLista = productoTieneItemsEnLista(prod.id);
            const tarjeta = document.createElement('div');
            tarjeta.className = 'tarjetaProducto' + (tieneEnLista ? ' seleccionado' : '') + (agotado ? ' agotado' : '');

            tarjeta.addEventListener('click', function () {
              abrirDetalleProducto(prod);
            });

            const textoEstado = String(prod.disponibilidad || prod.nota || 'Disponible').trim();
            let claseEstado = 'badge-disponible';
            if (agotado) {
              claseEstado = 'badge-agotado';
            } else if (/pedido|encargo|pocas|limitad/i.test(textoEstado)) {
              claseEstado = 'badge-pedido';
            }

            const badgeEstadoHtml = textoEstado
              ? '<span class="badge-estado ' + claseEstado + '">' + escHtml(textoEstado) + '</span>'
              : '';

            const tienePaq = prod.precioPaq > 0;
            const unidadPrinc = tienePaq ? 'paq' : 'kg';
            const precioPrinc = tienePaq ? prod.precioPaq : prod.precioKg;
            const sufijoPrinc = unidadPrinc === 'kg'
              ? ' <span style="font-size:13px; font-weight:500; color:var(--ink-2);">/ kg aprox.</span>'
              : ' <span style="font-size:12.5px; font-weight:500; color:var(--ink-2);">/ und.</span>';

            const colIzq = document.createElement('div');
            colIzq.className = 'prodColIzquierda';
            colIzq.innerHTML =
              '<div class="prodNombre">' + escHtml(prod.nombre) + '</div>' +
              '<div class="prodBadges">' +
                badgeEstadoHtml +
                (prod.rangoPeso ? '<span class="badgeNotaProd">Peso aprox. ' + escHtml(prod.rangoPeso) + '</span>' : '') +
              '</div>' +
              (precioPrinc > 0
                ? '<div class="infoPrecioProd"><span class="valorPrecio">' + escHtml(formatearPesos(precioPrinc)) + '</span>' + sufijoPrinc + '</div>'
                : '');

            const colDer = document.createElement('div');
            colDer.className = 'prodColDerecha';

            const urlImg = imgTam(escUrl(prod.imagen), 320);
            if (urlImg) {
              colDer.innerHTML = '<img class="prodImg" src="' + escHtml(urlImg) + '" alt="' + escHtml(prod.nombre) + '" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.display=\'none\'">';
            }

            if (precioPrinc > 0) {
              // Mismo tramo por defecto que usa el detalle -> misma clave -> misma cantidad
              const subDefecto = (unidadPrinc === 'kg') ? subRangoPorDefecto(prod) : null;
              const keyDirecta = claveSubRango(prod, unidadPrinc, subDefecto);
              const enListaDirecta = listaPedidoMap.get(keyDirecta);

              if (enListaDirecta) {
                const stepper = document.createElement('div');
                stepper.className = 'stepperCantidad';
                stepper.innerHTML =
                  '<button type="button" class="btnStep" aria-label="Restar">−</button>' +
                  '<span class="numStep">' + escHtml(enListaDirecta.cantidad) + '</span>' +
                  '<button type="button" class="btnStep" aria-label="Sumar">+</button>';

                // Tocar cerca de los botones (aunque no caiga justo en ellos) nunca abre el producto
                stepper.addEventListener('click', function (e) { e.stopPropagation(); });

                const botones = stepper.querySelectorAll('.btnStep');
                botones[0].addEventListener('click', function () { cambiarCantidadItem(keyDirecta, -1); });
                botones[1].addEventListener('click', function () { cambiarCantidadItem(keyDirecta, 1); });
                colDer.appendChild(stepper);
              } else {
                const btnAdd = document.createElement('button');
                btnAdd.type = 'button';
                btnAdd.className = 'btnAgregarProd';
                btnAdd.textContent = agotado ? 'Agotado' : '+ Agregar';
                btnAdd.disabled = agotado;
                btnAdd.addEventListener('click', function (e) {
                  e.stopPropagation();
                  agregarALista(prod, unidadPrinc, precioPrinc, subDefecto);
                });
                colDer.appendChild(btnAdd);
              }
            }

            tarjeta.appendChild(colIzq);
            tarjeta.appendChild(colDer);
            bloqueGrupo.appendChild(tarjeta);
          });

          const catMeta = datosProductos.categorias.find(function (c) { return c.nombre === nombreCat; });
          if (catMeta && catMeta.notaPie) {
            const notaEl = document.createElement('div');
            notaEl.className = 'notaPieCategoria';
            notaEl.textContent = catMeta.notaPie;
            bloqueGrupo.appendChild(notaEl);
          }

          listaProdEl.appendChild(bloqueGrupo);
        });
      }
      // Usa la lista precargada si existe; si no, la pide normalmente
function pedirProductos(forzar) {
  const pf = window.__pfProductos;
  window.__pfProductos = null;
  if (pf && !forzar) {
    return pf.then(function (r) { return (r && r.ok) ? r : llamarAppsScript('productos'); });
  }
  return llamarAppsScript('productos');
}
      function cargarListaProductos(forzar) {
        if ((productosCargados && !forzar) || cargandoProductos) return;
        cargandoProductos = true;
        listaProdEl.innerHTML =
          '<div class="estadoVisor">' +
            '<div class="iosActivity" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>' +
            '<span>Cargando lista de precios...</span>' +
          '</div>';

          pedirProductos(forzar)
            .then(function (res) {
            cargandoProductos = false;
            if (!res || !res.ok || !res.productos || !res.productos.length) {
              if (CONFIG_INICIAL.tieneCatalogo) {
                cambiarVistaCatalogo('pdf');
              } else {
                listaProdEl.innerHTML = '<div class="estadoVisor"><span>No hay productos disponibles en este momento.</span></div>';
              }
              return;
            }
            productosCargados = true;
            // Calienta el visor y el PDF solo si NO está en modo eficiencia
            if (!document.documentElement.classList.contains('modo-eficiencia')) {
              setTimeout(function () {
                asegurarPdfJs().catch(function () {});
                if (!pdfCargado && !cargandoPdf && !window.__pfCatalogo && CONFIG_INICIAL.tieneCatalogo) {
                  window.__pfCatalogo = llamarAppsScript('catalogo').catch(function () { return null; });
                }
              }, 1500);
            }
            (res.productos || []).forEach(normalizarRangosAgotados);
            datosProductos = {
              titulo: res.titulo || 'Nuestro Catálogo',
              categorias: res.categorias || [],
              productos: res.productos || []
            };
                        renderizarChipsCategorias();
            renderizarListaProductos();
            asegurarBotonWaPie();
            if (!forzar && $('vistaCatalogo').classList.contains('activa')) cuadrarVistaCatalogo();
          })
          .catch(function (err) {
            cargandoProductos = false;
            listaProdEl.innerHTML = '<div class="estadoVisor"><span>No se pudo cargar la lista: ' + escHtml(err && err.message ? err.message : err) + '</span></div>';
            if (!forzar && $('vistaCatalogo').classList.contains('activa')) cuadrarVistaCatalogo();
          });
      }

      function cambiarVistaCatalogo(modo) {
        const esPdf = modo === 'pdf';
        vistaActualCat = esPdf ? 'pdf' : 'lista';

        const maxTx = switchCatEl.clientWidth - 8 - thumbCatEl.offsetWidth;
        const tx = esPdf ? Math.max(0, maxTx) : 0;
        thumbCatEl.style.setProperty('--tx', tx + 'px');
        thumbCatEl.style.transform = 'translateX(' + tx + 'px)';

        opcionesCat.forEach(function (btn, idx) {
          const act = (esPdf && idx === 1) || (!esPdf && idx === 0);
          btn.classList.toggle('activa', act);
          btn.setAttribute('aria-selected', String(act));
        });

        bloqueLista.style.display = esPdf ? 'none' : 'flex';
        bloquePdf.style.display = esPdf ? 'block' : 'none';

          if (esPdf) {
    cargarPdfSiHaceFalta();
  } else {
    cargarListaProductos(false);
  }

  // Autoscroll: deja visible el switch y el botón "Pedir por WhatsApp"
  // (si los datos aún cargan, se vuelve a cuadrar solo cuando terminen)
  if ($('vistaCatalogo').classList.contains('activa')) cuadrarVistaCatalogo();
}

      opcionesCat.forEach(function (btn) {
        btn.addEventListener('click', function () {
          cambiarVistaCatalogo(btn.dataset.vistaCat);
        });
      });
/* Envoltorio: al cambiar la búsqueda o la categoría la lista vuelve arriba;
   al cambiar de categoría las tarjetas entran con animación escalonada.
   En cualquier otro redibujado (agregar al pedido, etc.) conserva su posición. */
(function () {
  const renderBase = renderizarListaProductos;
  renderizarListaProductos = function () {
    const consulta = claveConsulta();
    const top = listaProdEl.scrollTop;
    const cambioCat = ultimaCategoriaRender !== null && categoriaActiva !== ultimaCategoriaRender;
    listaProdEl.classList.toggle('animarEntrada', cambioCat);
    renderBase();
    const cambio = consulta !== ultimaConsultaRender || categoriaActiva !== ultimaCategoriaRender;
    listaProdEl.scrollTop = cambio ? 0 : top;
    if (cambioCat) {
      const tarjetas = listaProdEl.querySelectorAll('.tarjetaProducto');
      for (let i = 0; i < tarjetas.length && i < 12; i++) tarjetas[i].style.setProperty('--i', i);
    }
    ultimaConsultaRender = consulta;
    ultimaCategoriaRender = categoriaActiva;
  };
})();
let ultimaConsultaRender = null;
let ultimaCategoriaRender = null;
let rafBusqueda = 0;
/* Chips: conservar el desplazamiento horizontal y centrar el chip activo */
(function () {
  const chipsBase = renderizarChipsCategorias;
  renderizarChipsCategorias = function () {
    const prev = filtrosCatEl.scrollLeft;
    chipsBase();
    filtrosCatEl.scrollLeft = prev;
    const act = filtrosCatEl.querySelector('.chipCategoria.activa');
    if (!act) return;
    const dest = act.getBoundingClientRect().left - filtrosCatEl.getBoundingClientRect().left
      + filtrosCatEl.scrollLeft - (filtrosCatEl.clientWidth - act.offsetWidth) / 2;
    filtrosCatEl.scrollTo({ left: Math.max(0, dest), behavior: 'smooth' });
  };
})();
inputBuscar.addEventListener('input', function () {
  textoBusqueda = inputBuscar.value;
  btnLimpiarBusq.classList.toggle('visible', textoBusqueda.length > 0);
  // Sin retraso artificial: se agrupa al siguiente fotograma y solo si la consulta cambió
  cancelAnimationFrame(rafBusqueda);
  rafBusqueda = requestAnimationFrame(function () {
    if (claveConsulta() === ultimaConsultaRender) return;
    renderizarListaProductos();
  });
});

// En el celular, "Buscar" del teclado cierra el teclado para ver los resultados completos
inputBuscar.addEventListener('keydown', function (e) {
  if (e.key === 'Enter') { e.preventDefault(); inputBuscar.blur(); }
});

      btnLimpiarBusq.addEventListener('click', function () {
        textoBusqueda = '';
        inputBuscar.value = '';
        btnLimpiarBusq.classList.remove('visible');
        renderizarListaProductos();
        inputBuscar.focus();
      });

      $('btnAbrirModalPedido').addEventListener('click', function () {
        if (window.PedidoModalApp) window.PedidoModalApp.abrir(1);
      });

      window.addEventListener('resize', function () {
        const maxTx = switchCatEl.clientWidth - 8 - thumbCatEl.offsetWidth;
        const tx = vistaActualCat === 'pdf' ? Math.max(0, maxTx) : 0;
        thumbCatEl.style.setProperty('--tx', tx + 'px');
        thumbCatEl.style.transform = 'translateX(' + tx + 'px)';
      });

      // --- VISOR PDF ---
      function actualizarControlesZoom() {
        lblZoom.textContent = Math.round(zoom * 100) + '%';
        btnOut.disabled = zoom <= ZOOM_MIN + 0.01;
        btnIn.disabled = zoom >= ZOOM_MAX - 0.01;
        btnReset.disabled = Math.abs(zoom - 1) < 0.01;
      }

      function aplicarZoom(nuevoZoom, focoX, focoY) {
        const clamped = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, nuevoZoom));
        if (Math.abs(clamped - zoom) < 0.005) return;

        const rect = marco.getBoundingClientRect();
        const fx = typeof focoX === 'number' ? focoX : rect.width / 2;
        const fy = typeof focoY === 'number' ? focoY : rect.height / 2;

        const ratio = clamped / zoom;
        const nuevoScrollLeft = (marco.scrollLeft + fx) * ratio - fx;
        const nuevoScrollTop = (marco.scrollTop + fy) * ratio - fy;

        zoom = clamped;
        const hojas = lista.querySelectorAll('.hojaPdf');
        hojas.forEach(function (cv) {
          const baseW = Number(cv.dataset.baseW);
          const baseH = Number(cv.dataset.baseH);
          if (baseW && baseH) {
            cv.style.width = Math.round(baseW * zoom) + 'px';
            cv.style.height = Math.round(baseH * zoom) + 'px';
          }
        });

        marco.scrollLeft = Math.max(0, nuevoScrollLeft);
        marco.scrollTop = Math.max(0, nuevoScrollTop);
        actualizarControlesZoom();
        redibujarHojasVisiblesPorZoom();
      }

      function distanciaToques(t1, t2) {
        return Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
      }

      marco.addEventListener('touchstart', function (e) {
        if (e.touches.length === 2) {
          pellizcando = true;
          distInicial = distanciaToques(e.touches[0], e.touches[1]);
          zoomInicialPellizco = zoom;

          const rect = marco.getBoundingClientRect();
          puntoFocalX = ((e.touches[0].clientX + e.touches[1].clientX) / 2) - rect.left;
          puntoFocalY = ((e.touches[0].clientY + e.touches[1].clientY) / 2) - rect.top;
          anclaScrollX = (marco.scrollLeft + puntoFocalX) / zoomInicialPellizco;
          anclaScrollY = (marco.scrollTop + puntoFocalY) / zoomInicialPellizco;
        }
      }, { passive: true });

      marco.addEventListener('touchmove', function (e) {
        if (!pellizcando || e.touches.length !== 2) return;
        e.preventDefault();

        const distActual = distanciaToques(e.touches[0], e.touches[1]);
        if (distInicial <= 0) return;

        const escala = distActual / distInicial;
        const nuevoZoom = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, zoomInicialPellizco * escala));
        zoom = nuevoZoom;

        const hojas = lista.querySelectorAll('.hojaPdf');
        hojas.forEach(function (cv) {
          const baseW = Number(cv.dataset.baseW);
          const baseH = Number(cv.dataset.baseH);
          if (baseW && baseH) {
            cv.style.width = Math.round(baseW * zoom) + 'px';
            cv.style.height = Math.round(baseH * zoom) + 'px';
          }
        });

        marco.scrollLeft = Math.max(0, anclaScrollX * zoom - puntoFocalX);
        marco.scrollTop = Math.max(0, anclaScrollY * zoom - puntoFocalY);
        actualizarControlesZoom();
      }, { passive: false });

      marco.addEventListener('touchend', function (e) {
        if (e.touches.length < 2) {
          pellizcando = false;
          redibujarHojasVisiblesPorZoom();
        }
      }, { passive: true });

      marco.addEventListener('wheel', function (e) {
        if (!e.ctrlKey && !e.metaKey) return;
        e.preventDefault();
        const rect = marco.getBoundingClientRect();
        const factor = e.deltaY < 0 ? 1.12 : 0.89;
        aplicarZoom(zoom * factor, e.clientX - rect.left, e.clientY - rect.top);
      }, { passive: false });
      marco.addEventListener('scroll', function () {
        if (zoom > 1.15 && !pellizcando) redibujarHojasVisiblesPorZoom();
      }, { passive: true });
      btnIn.addEventListener('click', function () { aplicarZoom(zoom + 0.35); });
      btnOut.addEventListener('click', function () { aplicarZoom(zoom - 0.35); });
      btnReset.addEventListener('click', function () { aplicarZoom(1); });

      function base64AUint8Array(b64) {
        const bin = atob(b64);
        const len = bin.length;
        const bytes = new Uint8Array(len);
        for (let i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
        return bytes;
      }

      async function renderizarTodasLasPaginas(pdf) {
          // Conserva el indicador de carga hasta que la primera hoja esté lista
  Array.prototype.slice.call(lista.children).forEach(function (h) { if (h !== estado) h.remove(); });
  estado.classList.add('cargandoHojas');
        const total = pdf.numPages;
        lblPaginas.textContent = total + (total === 1 ? ' página' : ' páginas');

        const anchoDisponible = Math.max(260, marco.clientWidth - 28);
        const esEficiencia = document.documentElement.classList.contains('modo-eficiencia');
        const dpr = Math.min(window.devicePixelRatio || 1, esEficiencia ? 1.25 : 2);
        const factorNitidez = esEficiencia ? dpr : dpr * 1.15;
        // Dibujo perezoso: una cola para no saturar el celular
let colaDibujo = Promise.resolve();
function quitarIndicadorCarga() {
  if (estado.parentNode !== lista) return;
  estado.style.transition = 'opacity .25s ease';
  estado.style.opacity = '0';
  setTimeout(function () {
    if (estado.parentNode) estado.parentNode.removeChild(estado);
    estado.style.opacity = '';
    estado.style.transition = '';
    estado.classList.remove('cargandoHojas');
  }, 260);
}

function dibujarHoja(canvas) {
  const r = canvas._render;
  if (!r || r.hecha) return colaDibujo;
  r.hecha = true;
  const mostrar = function () {
    requestAnimationFrame(function () {
      canvas.classList.add('hoja-lista');   // aparece con fade
      quitarIndicadorCarga();
    });
  };
  colaDibujo = colaDibujo
    .then(function () { return r.page.render({ canvasContext: r.ctx, viewport: r.vp }).promise; })
    .then(mostrar, mostrar);                // si una hoja falla, igual se muestra
  return colaDibujo;
}
const observadorPaginas = new IntersectionObserver(function (entradas) {
  entradas.forEach(function (en) {
    if (en.isIntersecting) { observadorPaginas.unobserve(en.target); dibujarHoja(en.target); }
  });
}, { root: marco, rootMargin: '800px 0px' });

        for (let num = 1; num <= total; num++) {
          const page = await pdf.getPage(num);
          const vpBase = page.getViewport({ scale: 1 });
          const escalaAjuste = anchoDisponible / vpBase.width;
          const baseW = Math.floor(vpBase.width * escalaAjuste);
          const baseH = Math.floor(vpBase.height * escalaAjuste);

          const vpRender = page.getViewport({ scale: escalaAjuste * factorNitidez });
          const canvas = document.createElement('canvas');
          canvas.className = 'hojaPdf';
          canvas.width = Math.floor(vpRender.width);
          canvas.height = Math.floor(vpRender.height);
          canvas.style.width = Math.round(baseW * zoom) + 'px';
          canvas.style.height = Math.round(baseH * zoom) + 'px';
          canvas.dataset.baseW = String(baseW);
          canvas.dataset.baseH = String(baseH);
          canvas.dataset.escalaRender = String(factorNitidez);
          lista.appendChild(canvas);
          const ctx = canvas.getContext('2d', { alpha: false });
          ctx.fillStyle = '#fff';
ctx.fillRect(0, 0, canvas.width, canvas.height);   // hoja blanca mientras se dibuja
canvas._render = { page: page, ctx: ctx, vp: vpRender, hecha: false };
observadorPaginas.observe(canvas);
if (num <= 2) await dibujarHoja(canvas);            // las 2 primeras salen de inmediato
        }
        // Red de seguridad: solo en equipos potentes se completan todas en segundo plano
        if (!document.documentElement.classList.contains('modo-eficiencia')) {
          setTimeout(function () {
            lista.querySelectorAll('canvas.hojaPdf').forEach(dibujarHoja);
          }, 1500);
        }
        actualizarControlesZoom();
      }

      function asegurarBotonWaPie() {
        pie.innerHTML = '';
        if (!WhatsAppOrigenApp.getNumero()) return;
        const aWa = document.createElement('a');
        aWa.target = '_blank';
        aWa.rel = 'noopener noreferrer';
        aWa.className = 'btnEnlace btnWa';
        aWa.href = WhatsAppOrigenApp.getUrlConTexto('Hola, estuve mirando su catálogo y quisiera hacer un pedido.');
        aWa.innerHTML =
          '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M20.5 3.5A11.8 11.8 0 0 0 12 0C5.4 0 0 5.4 0 12c0 2.1.5 4.2 1.6 6L0 24l6.2-1.6c1.8 1 3.8 1.5 5.8 1.5 6.6 0 12-5.4 12-12 0-3.2-1.2-6.2-3.5-8.4zM12 21.8c-1.8 0-3.5-.5-5.1-1.4l-.4-.2-3.7 1 1-3.6-.2-.4A9.8 9.8 0 0 1 2.2 12c0-5.4 4.4-9.8 9.8-9.8 2.6 0 5.1 1 6.9 2.9a9.8 9.8 0 0 1 2.9 6.9c0 5.4-4.4 9.8-9.8 9.8zm5.4-7.3c-.3-.1-1.7-.9-2-1-.3-.1-.5-.1-.7.1-.2.3-.8 1-.9 1.2-.2.2-.3.2-.6.1-.3-.1-1.2-.5-2.4-1.5-.9-.8-1.5-1.8-1.7-2.1-.2-.3 0-.5.1-.6.1-.1.3-.3.4-.5.2-.2.2-.3.3-.5.1-.2 0-.4 0-.5-.1-.1-.7-1.6-.9-2.2-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.5s1.1 2.9 1.2 3.1c.2.2 2.1 3.2 5.1 4.5.7.3 1.3.5 1.7.6.7.2 1.4.2 1.9.1.6-.1 1.7-.7 2-1.4.2-.7.2-1.3.2-1.4-.1-.1-.3-.2-.6-.3z"/></svg>' +
          '<span>Pedir por WhatsApp</span>';
        pie.appendChild(aWa);
      }

      function asegurarPdfJs() {
        if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
        return new Promise(function (resolve, reject) {
          const s = document.createElement('script');
          s.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
          s.crossOrigin = 'anonymous';
          s.onload = function () {
            window.pdfjsLib.GlobalWorkerOptions.workerSrc =
              'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
            resolve(window.pdfjsLib);
          };
          s.onerror = function () { reject(new Error('No se pudo cargar el visor PDF.')); };
          document.head.appendChild(s);
        });
      }
      // Usa el PDF precargado si existe; si no, lo pide normalmente
function pedirCatalogo(forzar) {
  const pf = window.__pfCatalogo;
  window.__pfCatalogo = null;
  if (pf && !forzar) {
    return pf.then(function (r) { return (r && r.ok && r.base64) ? r : llamarAppsScript('catalogo'); });
  }
  return llamarAppsScript('catalogo');
}
      let _timerProgresoPdf = null;
      let _pctPdf = 0;

      function actualizarBarraPdf(pct, texto) {
        _pctPdf = Math.max(_pctPdf, Math.min(100, pct));
        const relleno = $('barraPdfRelleno');
        const lblTxt = $('lblBarraPdfTxt');
        const lblPct = $('lblBarraPdfPct');
        if (relleno) relleno.style.width = _pctPdf.toFixed(1) + '%';
        if (lblTxt && texto) lblTxt.textContent = texto;
        if (lblPct) lblPct.textContent = Math.round(_pctPdf) + '%';
      }

      function detenerAvanceSuavePdf() {
        clearInterval(_timerProgresoPdf);
        _timerProgresoPdf = null;
      }

      function iniciarAvanceSuavePdf(tope, velocidad) {
        detenerAvanceSuavePdf();
        _timerProgresoPdf = setInterval(function () {
          if (_pctPdf >= tope) return;
          // Avance proporcional: rápido al inicio, más suave al acercarse al tope (nunca se frena de golpe)
          const resto = tope - _pctPdf;
          actualizarBarraPdf(_pctPdf + Math.max(0.18, resto * velocidad));
        }, 120);
      }

      function cargarPdfSiHaceFalta(forzar) {
        if ((pdfCargado && !forzar) || cargandoPdf) return;
        cargandoPdf = true;
        _pctPdf = 0;
        asegurarBotonWaPie();

        estado.innerHTML =
          '<div class="barraCargaPdfWrap">' +
            '<div class="barraCargaPdfPista">' +
              '<div class="barraCargaPdfRelleno" id="barraPdfRelleno"></div>' +
            '</div>' +
            '<div class="barraCargaPdfMeta">' +
              '<span id="lblBarraPdfTxt">Preparando visor...</span>' +
              '<span id="lblBarraPdfPct">4%</span>' +
            '</div>' +
          '</div>';

        actualizarBarraPdf(4, 'Preparando visor...');
        iniciarAvanceSuavePdf(72, 0.032);

        const promesaPdfJs = asegurarPdfJs().then(function (lib) {
          actualizarBarraPdf(18, 'Descargando catálogo...');
          return lib;
        });

        Promise.all([promesaPdfJs, pedirCatalogo(forzar)])
          .then(async function (resultados) {
            const pdfjsLib = resultados[0];
            const res = resultados[1];
            cargandoPdf = false;
            detenerAvanceSuavePdf();

            if (!res || !res.ok || !res.base64) {
              estado.innerHTML = '<span>' + escHtml((res && res.msj) || 'El catálogo PDF no está disponible en este momento.') + '</span>';
              return;
            }

            actualizarBarraPdf(78, 'Abriendo documento...');
            const bytes = base64AUint8Array(res.base64);
            docPdf = await pdfjsLib.getDocument({ data: bytes }).promise;

            actualizarBarraPdf(88, 'Dibujando páginas...');
            pdfCargado = true;
            await renderizarTodasLasPaginas(docPdf);

            actualizarBarraPdf(100, '¡Listo!');
            if (!forzar && $('vistaCatalogo').classList.contains('activa')) cuadrarVistaCatalogo();
          })
          .catch(function (err) {
            cargandoPdf = false;
            detenerAvanceSuavePdf();
            estado.innerHTML = '<span>No se pudo cargar el catálogo: ' + escHtml(err && err.message ? err.message : err) + '</span>';
          });
      }

      function cargarSiHaceFalta() {
        asegurarBotonWaPie();
        if (vistaActualCat === 'pdf') {
          cargarPdfSiHaceFalta(false);
        } else {
          cargarListaProductos(false);
        }
      }

      function recargar() {
        cargarListaProductos(true);
        if (pdfCargado) cargarPdfSiHaceFalta(true);
      }

      let timerResize = null;
      let anchoVentana = window.innerWidth;
      window.addEventListener('resize', function () {
        // Si solo cambió la altura (barra del navegador), no tocar el zoom ni redibujar
        const cambioAncho = window.innerWidth !== anchoVentana;
        anchoVentana = window.innerWidth;
        if (!cambioAncho) return;
        if (!docPdf || !$('vistaCatalogo').classList.contains('activa') || vistaActualCat !== 'pdf') return;
        clearTimeout(timerResize);
        timerResize = setTimeout(function () {
          zoom = 1;
          renderizarTodasLasPaginas(docPdf);
        }, 250);
      });

      const vistaCatalogoEl = $('vistaCatalogo');
      const btnFullscreenCat = $('btnFullscreenCatalogo');
      const btnMinimizarFs = $('btnMinimizarFs');

      function alternarPantallaCompletaCatalogo(forzarEstado) {
        if (!vistaCatalogoEl) return;
        const activar = typeof forzarEstado === 'boolean'
          ? forzarEstado
          : !vistaCatalogoEl.classList.contains('catalogo-fullscreen');

        // Recordar en qué parte del catálogo iba la persona (0 = arriba, 1 = abajo)
        const recorridoAntes = marco.scrollHeight - marco.clientHeight;
        const posicion = recorridoAntes > 0 ? marco.scrollTop / recorridoAntes : 0;

        vistaCatalogoEl.classList.toggle('catalogo-fullscreen', activar);
document.documentElement.style.overflow = activar ? 'hidden' : '';
document.body.style.overflow = activar ? 'hidden' : '';

// Al salir de pantalla completa, reacomodar la vista en pantalla
if (!activar) cuadrarVistaCatalogo();

        if (docPdf) {
          setTimeout(function () {
            zoom = 1;
            renderizarTodasLasPaginas(docPdf).then(function () {
              const recorridoDespues = marco.scrollHeight - marco.clientHeight;
              marco.scrollTop = Math.max(0, posicion * recorridoDespues);
            });
          }, 120);
        }
      }

      if (btnFullscreenCat) {
        btnFullscreenCat.addEventListener('click', function () { alternarPantallaCompletaCatalogo(true); });
      }
      if (btnMinimizarFs) {
        btnMinimizarFs.addEventListener('click', function () { alternarPantallaCompletaCatalogo(false); });
      }
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && vistaCatalogoEl && vistaCatalogoEl.classList.contains('catalogo-fullscreen')) {
          alternarPantallaCompletaCatalogo(false);
        }
      });

      actualizarControlesZoom();
      return {
        cargarSiHaceFalta: cargarSiHaceFalta,
        recargar: recargar,
        asegurarBotonWaPie: asegurarBotonWaPie,
        cambiarCantidadItem: cambiarCantidadItem,
        eliminarItemLista: eliminarItemLista,
        obtenerItemsLista: obtenerItemsLista,
        esProductoAgotado: esProductoAgotado,
        resetearAFiltroTodos: function () {
          categoriaActiva = 'todas';
          renderizarChipsCategorias();
          renderizarListaProductos();
        },
        obtenerProductoPorNombre: function (nombreBuscado) {
          var q = normalizarTexto(nombreBuscado).trim();
          return datosProductos.productos.find(function (p) {
            return normalizarTexto(p.nombre).trim() === q;
          }) || datosProductos.productos.find(function (p) {
            var n = normalizarTexto(p.nombre).trim();
            return n.indexOf(q) !== -1 || q.indexOf(n) !== -1;
          }) || null;
        }
        
      };
    })();

    // =====================================================================
    //  DESLIZAR HACIA ABAJO PARA ACTUALIZAR (PULL-TO-REFRESH ESTILO iOS)
    // =====================================================================
    (function () {
      const indicador = $('ptrIndicador');
      const icono = $('ptrIcono');
      const spinner = $('ptrSpinner');
      const texto = $('ptrTexto');
      if (!indicador) return;

      const UMBRAL = 84;
      const MAX_ARRASTRE = 128;
      let inicioY = 0;
      let inicioX = 0;
      let arrastrando = false;
      let recargando = false;
      let desplazamiento = 0;

      function estaEnTopeSuperior() {
        return (window.scrollY || document.documentElement.scrollTop || 0) <= 2;
      }

      function vieneDeContenedorConScroll(target) {
        let el = target;
        while (el && el !== document.body) {
          if (el.scrollTop > 0) return true;
          if (el.id === 'visorMarco' || el.id === 'listaProductosMarco' || el.id === 'sheetBodyScroll' || el.classList.contains('leaflet-container')) {
            return true;
          }
          el = el.parentElement;
        }
        return false;
      }

      window.addEventListener('touchstart', function (e) {
        if (recargando || e.touches.length !== 1) return;
        const vCat = $('vistaCatalogo');
        if (vCat && vCat.classList.contains('catalogo-fullscreen')) return;
        if ($('overlaySheetPedido').classList.contains('abierto')) return;
        if ($('overlayDetalleProducto').classList.contains('abierto')) return;
        if (!estaEnTopeSuperior() || vieneDeContenedorConScroll(e.target)) return;

        inicioY = e.touches[0].clientY;
        inicioX = e.touches[0].clientX;
        arrastrando = true;
        desplazamiento = 0;
      }, { passive: true });

      window.addEventListener('touchmove', function (e) {
        if (!arrastrando || recargando || e.touches.length !== 1) return;
        const dy = e.touches[0].clientY - inicioY;
        const dx = Math.abs(e.touches[0].clientX - inicioX);

        if (dy <= 0 || dx > dy) {
          if (desplazamiento === 0) arrastrando = false;
          return;
        }

        if (!estaEnTopeSuperior()) {
          arrastrando = false;
          indicador.classList.remove('arrastrando', 'listo');
          indicador.style.opacity = '';
          indicador.style.transform = '';
          return;
        }

        desplazamiento = Math.min(MAX_ARRASTRE, Math.pow(dy, 0.84));
        const progreso = Math.min(1, desplazamiento / UMBRAL);
        const listo = desplazamiento >= UMBRAL;

        indicador.classList.add('arrastrando');
        indicador.classList.toggle('listo', listo);
        indicador.style.opacity = String(Math.min(1, progreso * 1.25));
        indicador.style.transform = 'translate(-50%, ' + Math.round(desplazamiento - 34) + 'px) scale(' + (0.9 + progreso * 0.1) + ')';
        texto.textContent = listo ? 'Suelta para actualizar' : 'Desliza para actualizar';
      }, { passive: true });

      function finalizarGesto() {
        if (!arrastrando) return;
        arrastrando = false;
        indicador.classList.remove('arrastrando');

        if (desplazamiento >= UMBRAL && !recargando) {
          recargando = true;
          indicador.classList.add('listo');
          indicador.style.opacity = '1';
          indicador.style.transform = 'translate(-50%, 16px) scale(1)';
          icono.style.display = 'none';
          spinner.style.display = 'inline-block';
          texto.textContent = 'Actualizando...';

          setTimeout(function () {
            try { localStorage.removeItem(CLAVE_CACHE_CFG); } catch (e) {}
            window.location.reload();
          }, 320);
        } else {
          indicador.classList.remove('listo');
          indicador.style.opacity = '';
          indicador.style.transform = '';
        }
        desplazamiento = 0;
      }

      window.addEventListener('touchend', finalizarGesto, { passive: true });
      window.addEventListener('touchcancel', finalizarGesto, { passive: true });
    })();

    // =====================================================================
    //  ARRANQUE ULTRARRÁPIDO (CACHÉ INSTANTÁNEA + SINCRONIZACIÓN EN VIVO)
    // =====================================================================
    (function () {
      const params = new URLSearchParams(window.location.search);
      const vistaParam = (params.get('vista') || params.get('v') || params.get('modo') || '').toLowerCase();

      function resolverVistaDestino(vistaBackend) {
        const v = vistaParam || String(vistaBackend || 'inicio').toLowerCase();
        if (v === 'mapa' || v === 'cobertura' || v === 'envios' || v === 'domicilios') return 'mapa';
        if (v === 'catalogo' || v === 'pdf' || v === 'productos') return 'catalogo';
        return 'inicio';
      }

      let hayCache = false;
      try {
        const rawCache = localStorage.getItem(CLAVE_CACHE_CFG);
        if (rawCache) {
          const parsed = JSON.parse(rawCache);
          if (parsed && parsed.ok) {
            CONFIG_INICIAL = Object.assign({}, CONFIG_INICIAL, parsed);
            hayCache = true;
          }
        }
      } catch (e) {}

      if (hayCache) {
        aplicarConfiguracionVisual();
        NavegacionApp.irA(resolverVistaDestino(CONFIG_INICIAL.vistaInicial));
        ocultarLoaderInicial();
      }

      const timerSeguridadLoader = setTimeout(ocultarLoaderInicial, 4500);
      // Precarga la lista de productos mientras el cliente mira el inicio
setTimeout(function () {
  if (CONFIG_INICIAL.tieneCatalogoInteractivo === false) return;
  window.__pfProductos = llamarAppsScript('productos').catch(function () { return null; });
}, 1500);

      llamarAppsScript('init')
        .then(function (cfg) {
          clearTimeout(timerSeguridadLoader);
          if (cfg && cfg.ok) {
            const minPrevio = CONFIG_INICIAL.minimoBogota;
            CONFIG_INICIAL = Object.assign({}, CONFIG_INICIAL, cfg);
            if (!(Number(CONFIG_INICIAL.minimoBogota) > 0)) {
              CONFIG_INICIAL.minimoBogota = minPrevio || 50000;
            }
            try { localStorage.setItem(CLAVE_CACHE_CFG, JSON.stringify(cfg)); } catch (e) {}
            aplicarConfiguracionVisual();
            if (!hayCache) {
              NavegacionApp.irA(resolverVistaDestino(CONFIG_INICIAL.vistaInicial));
            }
          } else if (!hayCache) {
            aplicarConfiguracionVisual();
            NavegacionApp.irA(resolverVistaDestino('inicio'));
          }
          ocultarLoaderInicial();
        })
        .catch(function () {
          clearTimeout(timerSeguridadLoader);
          if (!hayCache) {
            aplicarConfiguracionVisual();
            NavegacionApp.irA(resolverVistaDestino('inicio'));
          }
          ocultarLoaderInicial();
        });
    })();

    // =====================================================================
    //  GESTO NATIVO DE VOLVER / ATRÁS EN CELULAR (A PRUEBA DE FALLOS)
    // =====================================================================
    (function () {
      let ignorarPop = false;
      let timerIgnorar = null;
      let profundidad = 0;

      // Garantiza que siempre haya una marca inicial #inicio
      if (!window.location.hash) {
        try {
          window.history.replaceState({ lcdpNav: 'inicio' }, '', window.location.pathname + window.location.search + '#inicio');
        } catch (e) {}
      }

      function empujarEstado(etiqueta) {
        try {
          const urlBase = window.location.pathname + window.location.search;
          window.history.pushState({ lcdpNav: etiqueta }, '', urlBase + '#' + etiqueta);
          profundidad++;
        } catch (e) {}
      }

      function retrocederUnEstado() {
        if (profundidad > 0) {
          ignorarPop = true;
          clearTimeout(timerIgnorar);
          timerIgnorar = setTimeout(function () { ignorarPop = false; }, 350);
          profundidad--;
          try {
            window.history.back();
          } catch (e) {
            ignorarPop = false;
          }
        }
      }

      // Hook en navegación entre vistas principales
      const irAOriginal = NavegacionApp.irA;
      NavegacionApp.irA = function (nombreVista, desdePop) {
        const vistaActual = $('vistaCatalogo').classList.contains('activa')
          ? 'catalogo'
          : ($('vistaMapa').classList.contains('activa') ? 'mapa' : 'inicio');

        if (!desdePop) {
          if (nombreVista !== 'inicio' && vistaActual === 'inicio') {
            empujarEstado(nombreVista);
          } else if (nombreVista === 'inicio' && vistaActual !== 'inicio') {
            retrocederUnEstado();
          }
        }
        irAOriginal(nombreVista);
      };

      // Hook en AlertaApp (abrir y cerrar)
      const abrirAlertaOrig = AlertaApp.mostrar;
      AlertaApp.mostrar = function (esOk, titulo, mensaje) {
        if (!$('overlayAlerta').classList.contains('abierto')) {
          empujarEstado('alerta');
        }
        abrirAlertaOrig(esOk, titulo, mensaje);
      };
      const cerrarAlertaOrig = AlertaApp.cerrar;
      AlertaApp.cerrar = function (desdePop) {
        const estabaAbierta = $('overlayAlerta').classList.contains('abierto');
        cerrarAlertaOrig();
        if (estabaAbierta && !desdePop) retrocederUnEstado();
      };

      // Hook en PedidoModalApp (abrir y cerrar)
      const abrirPedidoOrig = window.PedidoModalApp.abrir;
      window.PedidoModalApp.abrir = function (paso) {
        if (!$('overlaySheetPedido').classList.contains('abierto')) {
          empujarEstado('pedido');
        }
        abrirPedidoOrig(paso);
      };
      const cerrarPedidoOrig = window.PedidoModalApp.cerrar;
      window.PedidoModalApp.cerrar = function (desdePop) {
        const estabaAbierto = $('overlaySheetPedido').classList.contains('abierto');
        cerrarPedidoOrig();
        if (estabaAbierto && !desdePop) retrocederUnEstado();
      };

      // Observar apertura y cierre del modal de detalle de producto
      const overlayDetalle = $('overlayDetalleProducto');
      let detalleAbiertoAntes = overlayDetalle.classList.contains('abierto');
      const obsDetalle = new MutationObserver(function () {
        const abiertoAhora = overlayDetalle.classList.contains('abierto');
        if (abiertoAhora && !detalleAbiertoAntes) {
          empujarEstado('detalle');
        } else if (!abiertoAhora && detalleAbiertoAntes && !ignorarPop) {
          retrocederUnEstado();
        }
        detalleAbiertoAntes = abiertoAhora;
      });
      obsDetalle.observe(overlayDetalle, { attributes: true, attributeFilter: ['class'] });

      // Observar pantalla completa del PDF
      const vistaCat = $('vistaCatalogo');
      let fsAbiertoAntes = vistaCat.classList.contains('catalogo-fullscreen');
      const obsFs = new MutationObserver(function () {
        const fsAhora = vistaCat.classList.contains('catalogo-fullscreen');
        if (fsAhora && !fsAbiertoAntes) {
          empujarEstado('pdf');
        } else if (!fsAhora && fsAbiertoAntes && !ignorarPop) {
          retrocederUnEstado();
        }
        fsAbiertoAntes = fsAhora;
      });
      obsFs.observe(vistaCat, { attributes: true, attributeFilter: ['class'] });

      window.addEventListener('popstate', function () {
        if (ignorarPop) {
          ignorarPop = false;
          clearTimeout(timerIgnorar);
          return;
        }
        if (profundidad > 0) profundidad--;

        // 1. Cerrar alerta si está abierta
        if ($('overlayAlerta').classList.contains('abierto')) {
          AlertaApp.cerrar(true);
          return;
        }
        // 2. Cerrar modal de detalle de producto si está abierto
        if (overlayDetalle.classList.contains('abierto')) {
          ignorarPop = true;
          clearTimeout(timerIgnorar);
          timerIgnorar = setTimeout(function () { ignorarPop = false; }, 350);
          $('btnCerrarDetalleProd').click();
          return;
        }
        // 3. Cerrar modal de lista de pedido si está abierto
        if ($('overlaySheetPedido').classList.contains('abierto')) {
          window.PedidoModalApp.cerrar(true);
          return;
        }
        // 4. Salir de pantalla completa del PDF si está activa
        if (vistaCat && vistaCat.classList.contains('catalogo-fullscreen')) {
          ignorarPop = true;
          clearTimeout(timerIgnorar);
          timerIgnorar = setTimeout(function () { ignorarPop = false; }, 350);
          $('btnMinimizarFs').click();
          return;
        }
        // 5. Volver a Inicio si estamos en Catálogo o Mapa
        if (vistaCat.classList.contains('activa') || $('vistaMapa').classList.contains('activa')) {
          NavegacionApp.irA('inicio', true);
        }
      });
    })();
