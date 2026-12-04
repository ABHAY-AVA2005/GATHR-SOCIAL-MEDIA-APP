// Updates search and social-preview metadata as routes change in the single-page app.
// Private or non-indexable routes receive neutral metadata and have canonical URLs removed.
import { useEffect } from "react";

const defaultTitle = "GATHR — Share moments and stay connected";
const defaultDescription = "Share moments and connect with people on GATHR.";

export default function usePageMetadata({
    title,
    description,
    indexable,
    imageUrl,
    type = "website",
    canonicalUrl,
}) {
    useEffect(() => {
        const pageTitle = indexable ? title : defaultTitle;
        const pageDescription = indexable ? description : defaultDescription;
        const setMeta = (selector, attribute, value, content) => {
            let meta = document.head.querySelector(selector);
            if (!meta) {
                meta = document.createElement("meta");
                meta.setAttribute(attribute, value);
                document.head.appendChild(meta);
            }
            meta.setAttribute("content", content);
        };
        const removeMeta = (selector) => document.head.querySelector(selector)?.remove();

        document.title = pageTitle;
        setMeta('meta[name="description"]', "name", "description", pageDescription);
        setMeta(
            'meta[name="robots"]',
            "name",
            "robots",
            indexable ? "index,follow" : "noindex,nofollow"
        );
        setMeta('meta[property="og:title"]', "property", "og:title", pageTitle);
        setMeta('meta[property="og:description"]', "property", "og:description", pageDescription);
        setMeta(
            'meta[property="og:type"]',
            "property",
            "og:type",
            indexable ? type : "website"
        );
        setMeta('meta[name="twitter:title"]', "name", "twitter:title", pageTitle);
        setMeta(
            'meta[name="twitter:description"]',
            "name",
            "twitter:description",
            pageDescription
        );

        let canonical = document.head.querySelector('link[rel="canonical"]');
        if (indexable && canonicalUrl) {
            if (!canonical) {
                canonical = document.createElement("link");
                canonical.rel = "canonical";
                document.head.appendChild(canonical);
            }
            canonical.href = canonicalUrl;
            setMeta('meta[property="og:url"]', "property", "og:url", canonicalUrl);
        } else {
            // Only public, indexable pages should advertise a canonical URL to search engines.
            // Removing the tag on other routes prevents stale public metadata from carrying over.
            canonical?.remove();
            removeMeta('meta[property="og:url"]');
        }

        if (indexable && imageUrl) {
            setMeta('meta[property="og:image"]', "property", "og:image", imageUrl);
            setMeta('meta[name="twitter:image"]', "name", "twitter:image", imageUrl);
        } else {
            removeMeta('meta[property="og:image"]');
            removeMeta('meta[name="twitter:image"]');
        }

        return () => {
            // Restore neutral metadata as the route unmounts so page-specific details do not linger.
            // The next route's effect then installs its own title, description, and social tags.
            document.title = defaultTitle;
            setMeta('meta[name="description"]', "name", "description", defaultDescription);
            removeMeta('meta[name="robots"]');
            setMeta('meta[property="og:title"]', "property", "og:title", defaultTitle);
            setMeta(
                'meta[property="og:description"]',
                "property",
                "og:description",
                defaultDescription
            );
            setMeta('meta[property="og:type"]', "property", "og:type", "website");
            setMeta('meta[name="twitter:title"]', "name", "twitter:title", defaultTitle);
            setMeta(
                'meta[name="twitter:description"]',
                "name",
                "twitter:description",
                defaultDescription
            );
            removeMeta('meta[property="og:url"]');
            removeMeta('meta[property="og:image"]');
            removeMeta('meta[name="twitter:image"]');
            removeMeta('link[rel="canonical"]');
        };
    }, [title, description, indexable, imageUrl, type, canonicalUrl]);
}
