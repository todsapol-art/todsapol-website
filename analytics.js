(function(){
  'use strict';
  if (window.__todsapolAnalyticsLoaded) return;
  var siteKey = "todsapol-website";
  var endpoint = 'https://hesqptegtvrsinrwfmem.supabase.co/functions/v1/track';
  try {
    if (localStorage.getItem('todsapol_analytics_exclude') === '1') return;
    window.__todsapolAnalyticsLoaded = true;
    var visitorKey = 'todsapol_analytics_visitor';
    var sessionKey = 'todsapol_analytics_session';
    var visitorId = localStorage.getItem(visitorKey);
    if (!visitorId) {
      visitorId = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : 'v-' + Date.now() + '-' + Math.random().toString(36).slice(2);
      localStorage.setItem(visitorKey, visitorId);
    }
    function getSessionId() {
      var activityKey = sessionKey + '_last_activity';
      var sessionId = sessionStorage.getItem(sessionKey);
      var lastActivity = Number(sessionStorage.getItem(activityKey) || 0);
      if (!sessionId || !lastActivity || Date.now() - lastActivity > 30 * 60 * 1000) {
        sessionId = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : 's-' + Date.now() + '-' + Math.random().toString(36).slice(2);
        sessionStorage.setItem(sessionKey, sessionId);
      }
      sessionStorage.setItem(activityKey, String(Date.now()));
      return sessionId;
    }
    var ua = navigator.userAgent || '';
    var platform = navigator.platform || '';
    var touchPoints = Number(navigator.maxTouchPoints || 0);
    var isIPad = /iPad/i.test(ua) || ((/Mac/i.test(platform) || /Macintosh/i.test(ua)) && touchPoints > 1);
    var isTablet = isIPad || /tablet|playbook|silk/i.test(ua);
    var deviceType = isTablet ? 'tablet' : (/mobile|android|iphone|ipod/i.test(ua) ? 'mobile' : 'desktop');
    var referrerHost = '';
    try {
      if (document.referrer) {
        var referrerUrl = new URL(document.referrer);
        referrerHost = referrerUrl.hostname;
        if (referrerUrl.hostname === 'todsapol-art.github.io') {
          var referrerPath = referrerUrl.pathname.replace(/\/+$/, '') || '/';
          referrerHost += referrerPath;
        }
      }
    } catch (_) {}
    var currentPagePath = location.pathname + location.hash;
    var lastObservedSessionId = null;
    function postPayload(body, preferBeacon) {
      if (preferBeacon && navigator.sendBeacon) {
        try { if (navigator.sendBeacon(endpoint, new Blob([body], {type:'text/plain;charset=UTF-8'}))) return; } catch (_) {}
      }
      fetch(endpoint, {method:'POST', mode:'cors', headers:{'Content-Type':'application/json'}, body:body, keepalive:true}).catch(function(){});
    }
    function send(payload, pathOverride, preferBeacon) {
      var activeSessionId = getSessionId();
      var pagePath = pathOverride || currentPagePath;
      // If the browser session expires while this page remains open, create a page-view
      // record for the new session before recording its first behavior event.
      if (lastObservedSessionId && activeSessionId !== lastObservedSessionId && payload.event_type) {
        var sessionStartBody = JSON.stringify({
          site_key:siteKey,
          visitor_id:visitorId,
          session_id:activeSessionId,
          page_path:pagePath,
          device_type:deviceType,
          referrer_host:referrerHost
        });
        postPayload(sessionStartBody, false);
      }
      lastObservedSessionId = activeSessionId;
      payload.site_key = siteKey;
      payload.visitor_id = visitorId;
      payload.session_id = activeSessionId;
      payload.page_path = pagePath;
      postPayload(JSON.stringify(payload), preferBeacon);
    }
    function recordPageView() {
      var pagePath = location.pathname + location.hash;
      if (pagePath === currentPagePath && window.__todsapolFirstViewRecorded) return;
      currentPagePath = pagePath;
      window.__todsapolFirstViewRecorded = true;
      scrollMilestones = {};
      send({device_type:deviceType, referrer_host:referrerHost}, pagePath);
    }
    var scrollMilestones = {};
    var active = document.visibilityState !== 'hidden';
    var activeSince = Date.now();
    var timeRemainderMs = 0;
    function flushTime(preferBeacon) {
      var now = Date.now();
      if (active) { timeRemainderMs += Math.max(0, now - activeSince); activeSince = now; }
      var seconds = Math.floor(timeRemainderMs / 1000);
      if (seconds > 0) {
        timeRemainderMs -= seconds * 1000;
        while (seconds > 0) {
          var chunk = Math.min(seconds, 300);
          send({event_type:'time', event_value:chunk}, currentPagePath, preferBeacon);
          seconds -= chunk;
        }
      }
    }
    recordPageView();
    window.setInterval(function() { flushTime(false); }, 5000);
    document.addEventListener('visibilitychange', function() {
      if (document.visibilityState === 'hidden') { flushTime(true); active = false; }
      else { active = true; activeSince = Date.now(); }
    });
    window.addEventListener('pagehide', function() { flushTime(true); });
    window.addEventListener('beforeunload', function() { flushTime(true); });
    window.addEventListener('pageshow', function(event) {
      if (event.persisted) {
        active = document.visibilityState !== 'hidden';
        activeSince = Date.now();
        window.__todsapolFirstViewRecorded = false;
        recordPageView();
      }
    });
    window.addEventListener('hashchange', function() { flushTime(); recordPageView(); });

    function recordScroll() {
      var doc = document.documentElement;
      var max = Math.max(doc.scrollHeight, document.body ? document.body.scrollHeight : 0) - window.innerHeight;
      var percent = max <= 0 ? 100 : Math.max(0, Math.min(100, Math.round((window.scrollY / max) * 100)));
      [25,50,75,100].forEach(function(mark) {
        if (percent >= mark && !scrollMilestones[mark]) {
          scrollMilestones[mark] = true;
          send({event_type:'scroll', event_label:'เลื่อนหน้าจอถึง ' + mark + '%', event_value:mark}, currentPagePath);
        }
      });
    }
    var scrollQueued = false;
    window.addEventListener('scroll', function() {
      if (scrollQueued) return;
      scrollQueued = true;
      window.requestAnimationFrame(function() { scrollQueued = false; recordScroll(); });
    }, {passive:true});
    window.addEventListener('resize', recordScroll, {passive:true});
    setTimeout(recordScroll, 500);

    function cleanLabel(value) { return String(value || '').replace(/\s+/g,' ').trim().slice(0,120); }
    function safeTarget(raw) {
      try { var u = new URL(raw, location.href); return (u.protocol === 'http:' || u.protocol === 'https:') ? u.host + u.pathname : u.protocol; }
      catch (_) { return ''; }
    }
    function contactChannel(href, label) {
      // In-page menu links (#contact etc.) only scroll the page; they are not a contact.
      if (String(href || '').charAt(0) === '#') return '';
      var value = String(href || '') + ' ' + String(label || '');
      if (/instagram\.com/i.test(value)) return 'Instagram';
      if (/line\.me|lin\.ee|line\.biz/i.test(value) || /\bLINE\b|ไลน์/i.test(value)) return 'LINE';
      if (/facebook\.com|fb\.com|m\.me/i.test(value) || /\bfacebook\b/i.test(value)) return 'Facebook';
      if (/wa\.me|whatsapp\.com/i.test(value) || /whatsapp/i.test(value)) return 'WhatsApp';
      if (/^\s*tel:|โทรศัพท์|โทรหา|โทรเลย/i.test(value)) return 'โทรศัพท์';
      if (/^\s*mailto:|อีเมล|email/i.test(value)) return 'อีเมล';
      if (/contact|book|จ้างงาน|ติดต่อ|สอบถาม|จองคิว|นัดหมาย/i.test(value)) return 'ช่องทางติดต่ออื่น';
      return '';
    }
    document.addEventListener('click', function(event) {
      var target = event.target;
      if (!target || !target.closest) return;
      var image = target.closest('img');
      if (image) {
        var imageLabel = cleanLabel(image.getAttribute('alt') || image.getAttribute('title') || 'ภาพผลงาน');
        send({event_type:'image_click', event_label:imageLabel, event_target:safeTarget(image.currentSrc || image.src), event_value:1}, currentPagePath);
        var imageLink = image.closest('a');
        if (imageLink) {
          var imageContactChannel = contactChannel(imageLink.getAttribute('href'), imageLink.getAttribute('aria-label') || imageLink.innerText || imageLink.textContent);
          if (imageContactChannel) send({event_type:'contact_click', event_label:imageContactChannel, event_target:safeTarget(imageLink.getAttribute('href')), event_value:1}, currentPagePath);
        }
        return;
      }
      var node = target.closest('a,button,[role="button"]');
      if (!node) return;
      var href = node.getAttribute('href') || '';
      var label = cleanLabel(node.getAttribute('aria-label') || node.getAttribute('title') || node.innerText || node.textContent || href || 'ปุ่ม');
      var channel = contactChannel(href, label);
      send({event_type:channel?'contact_click':'click', event_label:channel || label, event_target:safeTarget(href), event_value:1}, currentPagePath);
    }, true);
  } catch (_) {}
})();
