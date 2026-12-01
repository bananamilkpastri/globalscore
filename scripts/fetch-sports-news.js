const fs = require('fs');
const path = require('path');

const SPORTS_FEEDS = [
  { url: 'https://feeds.bbci.co.uk/sport/football/rss.xml', category: 'Football', source: 'BBC Sport' },
  { url: 'https://www.espn.com/espn/rss/soccer/news', category: 'Soccer', source: 'ESPN FC' }
];

function decodeHtml(str) {
  if (!str) return '';
  return str
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

function stripTags(html) {
  return decodeHtml(html).replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
}

function extractTag(xml, tag) {
  const match = xml.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i'));
  return match ? match[1] : '';
}

function extractImage(itemXml, descRaw) {
  const media = itemXml.match(/<media:thumbnail[^>]+url=["']([^"']+)["']/i)
    || itemXml.match(/<media:content[^>]+url=["']([^"']+)["']/i)
    || itemXml.match(/<enclosure[^>]+url=["']([^"']+)["']/i);
  if (media) return media[1];

  const img = decodeHtml(descRaw).match(/<img[^>]+src=["']([^"']+)["']/i);
  if (img) return img[1];

  return 'https://images.unsplash.com/photo-1579952363873-27f3bade9f55?auto=format&fit=crop&w=800&q=80';
}

function parseRss(xml, category, source) {
  const items = [];
  const matches = xml.match(/<item>([\s\S]*?)<\/item>/gi) || [];

  for (const itemXml of matches.slice(0, 10)) {
    const title = stripTags(extractTag(itemXml, 'title'));
    const link = stripTags(extractTag(itemXml, 'link'));
    const pubDate = stripTags(extractTag(itemXml, 'pubDate'));
    const descRaw = extractTag(itemXml, 'description');
    const excerpt = stripTags(descRaw).slice(0, 155) + '...';
    const image = extractImage(itemXml, descRaw);

    if (title && link) {
      items.push({
        id: Buffer.from(link).toString('base64').slice(0, 16),
        title,
        link,
        pubDate: pubDate ? new Date(pubDate).toISOString() : new Date().toISOString(),
        excerpt,
        image,
        category,
        source
      });
    }
  }
  return items;
}

async function main() {
  console.log('Fetching international sports news...');
  let allNews = [];

  for (const feed of SPORTS_FEEDS) {
    try {
      const res = await fetch(feed.url, { headers: { 'User-Agent': 'GlobalScore-Bot/1.0' } });
      if (!res.ok) continue;
      const xml = await res.text();
      const parsed = parseRss(xml, feed.category, feed.source);
      console.log(`Fetched ${parsed.length} articles from ${feed.source}`);
      allNews = allNews.concat(parsed);
    } catch (err) {
      console.error(`Error fetching ${feed.url}:`, err.message);
    }
  }

  allNews.sort((a, b) => new Date(b.pubDate) - new Date(a.pubDate));

  const dataDir = path.join(__dirname, '..', 'data');
  if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

  fs.writeFileSync(
    path.join(dataDir, 'news.json'),
    JSON.stringify({ lastUpdated: new Date().toISOString(), total: allNews.length, articles: allNews }, null, 2),
    'utf-8'
  );
  console.log(`Saved ${allNews.length} articles to data/news.json`);
}

main();
