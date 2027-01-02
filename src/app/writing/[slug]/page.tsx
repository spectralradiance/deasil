"use client";

import * as React from 'react';
import { Card, CardMedia, CardContent, Typography, Box } from '@mui/material';
import { client } from '../../sanity-client';
import imageUrlBuilder from '@sanity/image-url';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { portableTextToMarkdown } from '@portabletext/markdown';
import Link from "next/link";
import TableOfContents from './TableOfContents';
import type { SanityImageSource } from '@sanity/image-url';
import type { PortableTextBlock } from '@portabletext/types';
import type { Components } from 'react-markdown';

const slugify = (text: string) =>
  text.toLowerCase().replace(/\s+/g, '-').replace(/[^\w-]+/g, '');

// extract plain text from ReactMarkdown children to build matching heading ids
const nodeText = (children: React.ReactNode): string =>
  React.Children.toArray(children).map(c => (typeof c === 'string' ? c : '')).join('');

const headingComponents: Components = {
  h2: ({ children }: { children?: React.ReactNode }) => <h2 id={slugify(nodeText(children))}>{children}</h2>,
  h3: ({ children }: { children?: React.ReactNode }) => <h3 id={slugify(nodeText(children))}>{children}</h3>,
  h4: ({ children }: { children?: React.ReactNode }) => <h4 id={slugify(nodeText(children))}>{children}</h4>,
  h5: ({ children }: { children?: React.ReactNode }) => <h5 id={slugify(nodeText(children))}>{children}</h5>,
  p:  ({ children }: { children?: React.ReactNode }) => <p style={{ marginBottom: '1em' }}>{children}</p>,
};

const builder = imageUrlBuilder(client);

function urlFor(source: SanityImageSource) {
  return builder.image(source);
}

interface Post {
  _id: string;
  title: string;
  slug: {
    current: string;
  };
  description: string;
  author: {
    name: string;
    slug: {
      current: string;
    };
  };
  publishedAt: string;
  categories: {
    title: string;
    slug: {
      current: string;
    };
  }[];
  mainImage: SanityImageSource;
  body: PortableTextBlock[];
}

async function getPost(slug: string) {
  const post = await client.fetch<Post>(
    `*[_type == "post" && slug.current == $slug][0]{
    _id,
    title,
    slug,
    description,
    author->{name, slug},
    publishedAt,
    categories[]->{title, slug},
    mainImage,
    body
  }`,
    { slug }
  );
  return post;
}

import { useParams } from "next/navigation";
// ... existing code
export default function ArticleDetailPage() {
  const params = useParams();
  const slug = params.slug as string;
  const [article, setArticle] = React.useState<Post | null | undefined>(undefined); // undefined until it has loaded

  React.useEffect(() => {
    if (!slug) return;
    async function fetchPost() {
      const post = await getPost(slug);
      setArticle(post);
    }
    fetchPost();
  }, [slug]);

  if (article === undefined) return null;
  if (!article) return <Box data-reveal sx={{ p: { xs: 1, md: 4 } }}>Article not found.</Box>;

  return (
    <Box sx={{ p: { xs: 1, md: 4 } }}>
      {article.body && <TableOfContents body={article.body} />}
      <Box data-reveal sx={{ maxWidth: 700, mx: "auto", px: { xs: 0.5, md: 2 } }}>
        <Typography gutterBottom variant="h2" component="div">
          {article.title}
        </Typography>
        {article.description && (
          <Typography variant="h5" color="text.secondary" sx={{ mb: 2 }}>
            {article.description}
          </Typography>
        )}
        <Box sx={{ display: "flex", alignItems: "center", mb: 2 }}>
          {article.author && article.author.slug && (
            <Link href={`/writing/author/${article.author.slug.current}`} passHref>
              <Typography component="span" variant="body2" sx={{ mr: 1, textDecoration: 'none', color: 'inherit' }}>
                By {article.author.name}
              </Typography>
            </Link>
          )}
          {article.publishedAt && (
            <Typography variant="body2" color="text.secondary" sx={{ mr: 1 }}>
              | {new Date(article.publishedAt).toLocaleDateString()}
            </Typography>
          )}
          {article.categories && (
            <Box sx={{ display: 'flex', alignItems: 'center' }}>
              <Typography variant="body2" color="text.secondary" sx={{ mr: 1 }}>
                |
              </Typography>
              {article.categories.map((cat, index) => (
                cat.slug && <Link href={`/writing/category/${cat.slug.current}`} passHref key={cat.slug.current}>
                  <Typography component="span" variant="body2" color="text.secondary" sx={{ textDecoration: 'none', color: 'inherit' }}>
                    {cat.title}
                    {index < article.categories.length - 1 && ", "}
                  </Typography>
                </Link>
              ))}
            </Box>
          )}
        </Box>
        {article.mainImage && (
          <Card sx={{ mb: 2 }}>
            <CardMedia
              component="img"
              height="300"
              image={urlFor(article.mainImage).width(1400).url()}
              alt={article.title}
            />
          </Card>
        )}
        {article.body && (
          <ReactMarkdown remarkPlugins={[remarkGfm]} components={headingComponents}>
            {portableTextToMarkdown(article.body)}
          </ReactMarkdown>
        )}
      </Box>
    </Box>
  );
}
