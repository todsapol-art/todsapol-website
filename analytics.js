(function(){
  'use strict';
  var siteKey = "todsapol-website";
  var endpoint = "https://hesqptegtvrsinrwfmem.supabase.co/functions/v1/track";
  try {
    if (localStorage.getItem('todsapol_analytics_exclude') === '1') return;
    var visitorKey = 'todsapol_analytics_visitor';
    var sessionKey = 'todsapol_analytics_session';
    var visitorId = localStorage.getItem(visitorKey);
    if (!visitorId) { visitorId = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : 'v-' + Date.now() + '-' + Math.random().toString(36).slice(2); localStorage.setItem(visitorKey, visitorId); }
    function getSessionId() {
      var sessionId = sessionStorage.getItem(sessionKey);
      var activityKey = sessionKey + '_last_activity';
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
    var isIPad = /iPad/i.test(ua) ||
      ((/Mac/i.test(platform) || /Macintosh/i.test(ua)) && touchPoints > 1);
    var isTablet = isIPad || /tablet|playbook|silk/i.test(ua);
    var deviceType = isTablet ? 'tablet' :
      /mobile|android|iphone|ipod/i.test(ua) ? 'mobile' : 'desktop';
    var referrerHost = '';
    try { referrerHost = document.referrer ? new URL(document.referrer).hostname : ''; } catch (_) {}
    var lastPath = '';
    function recordPageView() {
      var pagePath = location.pathname + location.hash;
      if (pagePath === lastPath) return;
      lastPath = pagePath;
      var payload = {site_key:siteKey, visitor_id:visitorId, session_id:getSessionId(), device_type:deviceType, page_path:pagePath, referrer_host:referrerHost};
      fetch(endpoint, {method:'POST', mode:'cors', headers:{'Content-Type':'application/json'}, body:JSON.stringify(payload), keepalive:true}).catch(function(){});
    }
    recordPageView();
    window.addEventListener('hashchange', recordPageView);
  } catch (_) {}
})();
