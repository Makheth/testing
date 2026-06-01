// =============================================
// DataMark Technologies - Auth Module
// =============================================

var Auth = {
  signUp: async function(email, password, fullName, phone) {
    var client = await getSupabase();
    var res = await client.auth.signUp({
      email: email,
      password: password,
      options: { data: { full_name: fullName, phone: phone || '' } }
    });
    if (res.error) throw res.error;

    // The database trigger in supabase-setup.sql creates profiles reliably.
    // This client-side upsert is only a best-effort fallback for older schemas.
    if (res.data.user && res.data.session) {
      var profileRes = await client.from('profiles').upsert({
        id: res.data.user.id,
        full_name: fullName,
        email: email,
        phone: phone || '',
        role: 'customer'
      });
      if (profileRes.error) console.warn('Profile fallback upsert failed:', profileRes.error.message);
    }
    return res.data;
  },

  signIn: async function(email, password) {
    var client = await getSupabase();
    var res = await client.auth.signInWithPassword({ email: email, password: password });
    if (res.error) throw res.error;
    return res.data;
  },

  signOut: async function() {
    var client = await getSupabase();
    await client.auth.signOut();
    window.location.href = 'auth.html';
  },

  getProfile: async function(userId) {
    var client = await getSupabase();
    var res = await client.from('profiles').select('*').eq('id', userId).single();
    return res.data;
  },

  updateProfile: async function(userId, updates) {
    var client = await getSupabase();
    var res = await client.from('profiles').update(updates).eq('id', userId);
    if (res.error) throw res.error;
  },

  resetPassword: async function(email) {
    var client = await getSupabase();
    var res = await client.auth.resetPasswordForEmail(email);
    if (res.error) throw res.error;
  }
};
