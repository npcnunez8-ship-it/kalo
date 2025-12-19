const { supabase } = require('../supabase');

if (!supabase) {
  throw new Error('Supabase client not initialized. Check your .env file for SUPABASE_URL and SUPABASE_ANON_KEY');
}

// Authentication operations
const authDb = {
  // Register a new user
  async register(email, password) {
    // First, sign up with Supabase Auth
    const { data: authData, error: authError } = await supabase.auth.signUp({
      email,
      password
    });

    if (authError) {
      throw new Error(authError.message);
    }

    if (!authData.user) {
      throw new Error('Failed to create user');
    }

    // Then create profile entry
    const { data: profileData, error: profileError } = await supabase
      .from('profiles')
      .insert({
        id: authData.user.id,
        email: email
      })
      .select()
      .single();

    if (profileError) {
      // If profile creation fails, try to clean up auth user
      // Note: Supabase doesn't allow deleting users via anon key, so this is just a note
      throw new Error(`Account created but profile setup failed: ${profileError.message}`);
    }

    return {
      user: authData.user,
      profile: profileData,
      session: authData.session
    };
  },

  // Login user
  async login(email, password) {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password
    });

    if (error) {
      throw new Error(error.message);
    }

    if (!data.user || !data.session) {
      throw new Error('Login failed');
    }

    // Get user profile
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', data.user.id)
      .single();

    if (profileError && profileError.code !== 'PGRST116') {
      console.warn('Profile fetch error:', profileError.message);
    }

    return {
      user: data.user,
      profile: profile || { id: data.user.id, email: data.user.email },
      session: data.session
    };
  },

  // Get current user session
  async getSession() {
    const { data: { session }, error } = await supabase.auth.getSession();
    
    if (error) {
      throw new Error(error.message);
    }

    return session;
  },

  // Get user by session token
  async getUserByToken(accessToken) {
    const { data: { user }, error } = await supabase.auth.getUser(accessToken);
    
    if (error) {
      throw new Error(error.message);
    }

    return user;
  },

  // Logout (client-side operation, but included for completeness)
  async logout() {
    const { error } = await supabase.auth.signOut();
    
    if (error) {
      throw new Error(error.message);
    }

    return { success: true };
  },

  // Get user profile
  async getProfile(userId) {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return null;
      }
      throw error;
    }

    return data;
  },

  // Update user profile
  async updateProfile(userId, updates) {
    const { data, error } = await supabase
      .from('profiles')
      .update({
        ...updates,
        updated_at: new Date().toISOString()
      })
      .eq('id', userId)
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  // Update password
  async updatePassword(accessToken, newPassword) {
    const { data, error } = await supabase.auth.updateUser({
      password: newPassword
    });

    if (error) throw error;
    return data;
  }
};

module.exports = { authDb };

