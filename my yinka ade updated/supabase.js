// supabase.js

/**
 * IMPORTANT: Replace these with your Supabase Project URL and Anon Key
 */
const SUPABASE_URL = 'https://pncovrzkbisyflqsaiyj.supabase.co'; 
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBuY292cnprYmlzeWZscXNhaXlqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjM3Mjc1MDMsImV4cCI6MjA3OTMwMzUwM30.O4fKEOiyLjGBD5nEGEMahThY8MU0q1jK1sN3UtavsDo';

const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// --- Auth Functions ---

async function login(email, password) {
    const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
    if (error) return { success: false, error: error.message };
    return { success: true, data };
}

async function signup(email, password) {
    const { data, error } = await supabaseClient.auth.signUp({ email, password });
    if (error) return { success: false, error: error.message };
    return { success: true, data };
}

async function resetPassword(email) {
    const { data, error } = await supabaseClient.auth.resetPasswordForEmail(email, {
        redirectTo: window.location.href,
    });
    if (error) return { success: false, error: error.message };
    return { success: true, data };
}

async function updateUserPassword(newPassword) {
    const { data, error } = await supabaseClient.auth.updateUser({ password: newPassword });
    if (error) return { success: false, error: error.message };
    return { success: true, data };
}

async function logout() {
    await supabaseClient.auth.signOut();
}

async function getSession() {
    const { data: { session } } = await supabaseClient.auth.getSession();
    return session;
}

async function isLoggedIn() {
    const session = await getSession();
    return !!session;
}

// --- Database (Posts) Functions ---

async function fetchPosts() {
    const { data, error } = await supabaseClient
        .from('posts')
        .select('*')
        .eq('is_archived', false)
        .order('created_at', { ascending: false });
    if (error) { console.error('Error fetching posts:', error); return []; }
    return data;
}

async function fetchAllAdminPosts() {
    const { data, error } = await supabaseClient
        .from('posts')
        .select('*')
        .order('created_at', { ascending: false });
    if (error) return [];
    return data;
}

async function fetchPost(id) {
    const { data, error } = await supabaseClient.from('posts').select('*').eq('id', id).single();
    if (error) console.error('Error fetching post:', error);
    return data;
}

async function createPost(postData) {
    const { data, error } = await supabaseClient.from('posts').insert([postData]).select().single();
    if (error) { console.error('Error creating post:', error); return null; }
    return data;
}

async function updatePost(id, updates) {
    const { error } = await supabaseClient.from('posts').update(updates).eq('id', id);
    return !error;
}

async function archivePost(id) {
    const { error } = await supabaseClient.from('posts').update({ is_archived: true }).eq('id', id);
    return !error;
}

async function unarchivePost(id) {
    const { error } = await supabaseClient.from('posts').update({ is_archived: false }).eq('id', id);
    return !error;
}

async function deletePost(id) {
    const { error } = await supabaseClient.from('posts').delete().eq('id', id);
    return !error;
}

// --- Likes & Comments Functions ---

async function getLikes(postId) {
    const { data, error } = await supabaseClient.from('posts').select('likes').eq('id', postId).single();
    return data ? data.likes : 0;
}

async function incrementLikes(postId) {
    const { error } = await supabaseClient.rpc('increment_likes', { post_id: postId });
    return !error;
}

async function fetchComments(postId) {
    const { data, error } = await supabaseClient
        .from('comments')
        .select('*')
        .eq('post_id', postId)
        .order('created_at', { ascending: true });
    return data || [];
}

// NEW: Fetch ALL comments for the admin panel
async function fetchAllComments() {
    // We also select the post title to show context in the admin panel
    const { data, error } = await supabaseClient
        .from('comments')
        .select('*, posts(title)')
        .order('created_at', { ascending: false });
        
    if (error) {
        console.error("Error fetching all comments", error);
        return [];
    }
    return data;
}

async function createComment(commentData) {
    const { data, error } = await supabaseClient.from('comments').insert([commentData]).select().single();
    if (error) { console.error("Comment error", error); return null; }
    return data;
}

// NEW: Delete a comment
async function deleteComment(id) {
    const { error } = await supabaseClient.from('comments').delete().eq('id', id);
    if (error) {
        console.error("Error deleting comment", error);
        return false;
    }
    return true;
}

// --- Analytics Helper ---
async function getAnalytics() {
    // Get total posts
    const { count: postCount, error: postError } = await supabaseClient
        .from('posts')
        .select('*', { count: 'exact', head: true });

    // Get total comments
    const { count: commentCount, error: commentError } = await supabaseClient
        .from('comments')
        .select('*', { count: 'exact', head: true });

    // Get total likes (sum of 'likes' column in posts)
    // Note: Supabase doesn't have a simple 'sum' without RPC, so we fetch active posts and sum in JS for now.
    const { data: posts, error: likesError } = await supabaseClient
        .from('posts')
        .select('likes');

    const totalLikes = posts ? posts.reduce((sum, post) => sum + (post.likes || 0), 0) : 0;

    return {
        totalPosts: postCount || 0,
        totalComments: commentCount || 0,
        totalLikes: totalLikes
    };
}

// --- Storage ---
async function uploadFileAndGetUrl(file) {
    const bucket = 'post-images';
    const filePath = `${Date.now()}_${file.name.replace(/\s/g, '_')}`;
    const { data: sessionData } = await supabaseClient.auth.getSession();
    if (!sessionData.session) console.warn('No session for upload');
    const { error: uploadError } = await supabaseClient.storage.from(bucket).upload(filePath, file);
    if (uploadError) { console.error('Upload error:', uploadError); return null; }
    const { data } = supabaseClient.storage.from(bucket).getPublicUrl(filePath);
    return data.publicUrl;
}

// --- Subscriptions ---
function subscribeToPosts(callback) {
    return supabaseClient.channel('public:posts')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'posts' }, callback)
        .subscribe();
}

function subscribeToPostComments(postId, callback) {
    return supabaseClient.channel(`post_comments_${postId}`)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'comments', filter: `post_id=eq.${postId}` }, callback)
        .subscribe();
}

// Auth Listener
supabaseClient.auth.onAuthStateChange((event, session) => {
    if (event === 'PASSWORD_RECOVERY') {
        window.dispatchEvent(new CustomEvent('supabase:password_recovery'));
    }
});

window.supabase = {
    login, logout, signup, resetPassword, updateUserPassword,
    getSession, isLoggedIn,
    fetchPosts, fetchAllAdminPosts, fetchPost, 
    createPost, updatePost, deletePost, archivePost, unarchivePost,
    incrementLikes, getLikes, fetchComments, fetchAllComments, createComment, deleteComment,
    getAnalytics, // NEW
    uploadFileAndGetUrl, subscribeToPosts, subscribeToPostComments,
    getUserId: async () => (await getSession())?.user.id,
    formatDate: (isoString) => new Date(isoString).toLocaleDateString()
};