// GROQ filter for the posts shown in lists: leaves out the placeholder posts (test-post-1, ...),
// which still open at their own URLs.
export const LISTED_POSTS = `_type == "post" && !string::startsWith(slug.current, "test-post-")`;
