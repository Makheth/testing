// =============================================
// DataMark Technologies - Supabase Config
// =============================================
var SUPABASE_URL      = 'https://xtfnpkokdwsxwtlazopu.supabase.co';
var SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inh0Zm5wa29rZHdzeHd0bGF6b3B1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODAyMzk0ODYsImV4cCI6MjA5NTgxNTQ4Nn0.ta8NL1mBzj_F_5Gv_jNq3jPjJjbkh76-bw3hCsJcm2A';

var dmSupabaseClient = null;

function getAnonKeyProjectRef() {
  try {
    var payload = SUPABASE_ANON_KEY.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    while (payload.length % 4) payload += '=';
    return JSON.parse(atob(payload)).ref;
  } catch (err) {
    return null;
  }
}

function validateSupabaseConfig() {
  var keyRef = getAnonKeyProjectRef();
  var urlRef = new URL(SUPABASE_URL).hostname.split('.')[0];

  if (keyRef && urlRef !== keyRef) {
    throw new Error('Supabase URL project ref "' + urlRef + '" does not match anon key ref "' + keyRef + '". Update js/config.js so both values come from the same Supabase project.');
  }
}

function isSupabaseConfigured() {
  try {
    validateSupabaseConfig();
    return /^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(SUPABASE_URL) && SUPABASE_ANON_KEY.split('.').length === 3;
  } catch (err) {
    console.warn(err.message);
    return false;
  }
}

var supabaseReady = (function() {
  return new Promise(function(resolve, reject) {
    function init() {
      try {
        validateSupabaseConfig();
      } catch (err) {
        return reject(err);
      }

      if (dmSupabaseClient) {
        return resolve(dmSupabaseClient);
      }

      if (window.supabase && typeof window.supabase.createClient === 'function') {
        try {
          dmSupabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
          window.supabase = dmSupabaseClient;
          return resolve(dmSupabaseClient);
        } catch (err) {
          return reject(err);
        }
      }

      var script = document.createElement('script');
      script.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.js';
      script.async = false;
      script.onload = function() {
        try {
          dmSupabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
          window.supabase = dmSupabaseClient;
          resolve(dmSupabaseClient);
        } catch (err) {
          reject(err);
        }
      };
      script.onerror = function() {
        console.error('Failed to load Supabase client library.');
        reject(new Error('Failed to load Supabase client library.'));
      };
      document.head.appendChild(script);
    }

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', init);
    } else {
      init();
    }
  });
})();

function getSupabase() {
  return dmSupabaseClient ? Promise.resolve(dmSupabaseClient) : supabaseReady;
}

// =============================================
// Global Utilities
// =============================================
function showToast(message, type) {
  type = type || 'success';
  var existing = document.getElementById('dm-toast');
  if (existing) existing.remove();
  var toast = document.createElement('div');
  toast.id = 'dm-toast';
  toast.style.cssText = 'position:fixed;top:20px;right:20px;z-index:99999;padding:12px 20px;border-radius:6px;font-size:14px;font-weight:600;color:#fff;box-shadow:0 4px 16px rgba(0,0,0,0.2);background:' + (type === 'success' ? '#0288d1' : type === 'error' ? '#c62828' : '#333');
  toast.textContent = (type === 'success' ? '✓ ' : type === 'error' ? '✕ ' : 'ℹ ') + message;
  document.body.appendChild(toast);
  setTimeout(function(){ toast.remove(); }, 3000);
}

function formatPrice(price) {
  var amount = parseFloat(price || 0);
  if (isNaN(amount)) return 'M 0.00';
  return 'M ' + amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function getCart()      { return JSON.parse(localStorage.getItem('dm_cart') || '[]'); }
function saveCart(cart) { localStorage.setItem('dm_cart', JSON.stringify(cart)); updateCartBadge(); }

function updateCartBadge() {
  var count = getCart().reduce(function(s, i){ return s + i.qty; }, 0);
  document.querySelectorAll('.cart-badge').forEach(function(el){
    el.textContent = count;
    el.style.display = count > 0 ? 'flex' : 'none';
  });
}

function addToCart(product) {
  var cart = getCart();
  var ex = cart.find(function(i){ return i.id === product.id; });
  if (ex) ex.qty++;
  else cart.push(Object.assign({}, product, { qty: 1 }));
  saveCart(cart);
  showToast(product.name + ' added to cart!');
}

async function getCurrentUser() {
  var client = await getSupabase();
  var res = await client.auth.getUser();
  return res.data.user;
}

async function requireAuth() {
  await getSupabase();
  var user = await getCurrentUser();
  if (!user) window.location.href = 'auth.html';
  return user;
}

document.addEventListener('DOMContentLoaded', function(){
  updateCartBadge();
  var path = window.location.pathname.split('/').pop() || 'index.html';
  document.querySelectorAll('.nav-link').forEach(function(a){
    if (a.getAttribute('href') === path) a.classList.add('active');
  });
});
