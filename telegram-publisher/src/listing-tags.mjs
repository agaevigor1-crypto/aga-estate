const roomTag = /#(\d{1,2})комнат(?:ная|а|ы)?(?:@[a-z0-9_]+)?(?![\p{L}\p{N}_])/giu;
const roomPatterns = [
  /(?<!\p{L})(?<!\d[ \t]*)комнат(?:а|ы|ность)?[ \t]*[:·—–-]?[ \t]*(\d{1,2})(?!\d)/giu,
  /(?<![\p{L}\p{N}/])(\d{1,2})[ \t]*[-–]?[ \t]*[хx]?[ \t]*[-–]?[ \t]*(?:комнат(?:ная|ный|ное|ные|ных|ы|а)?|комн?\.?|хоналик|хонали|хона|xonali?|rooms?)(?![\p{L}\p{N}])/giu,
];
const layout = /(?:^|\s)(\d{1,2})\s*\/\s*(\d{1,2})\s*\/\s*(\d{1,2})(?![\d/])/gu;

export function detectRooms(text) {
  const source = text.replace(roomTag, ' ');
  let matches = roomPatterns.flatMap(pattern => [...source.matchAll(pattern)]);
  if (!matches.length) {
    matches = [...source.matchAll(layout)].filter(match => +match[2] <= +match[3]);
  }
  if (!matches.length) matches = [...text.matchAll(roomTag)];
  const counts = new Set(matches.map(match => Number(match[1])));
  const [rooms] = counts;
  return counts.size === 1 && rooms >= 1 && rooms <= 20 ? rooms : null;
}

export function housingType(text) {
  const secondary = /вторич(?:к|н)|ikkilamchi/iu.test(text) && !/не\s+вторич/iu.test(text);
  const newBuild = /новостро|новый дом|первичн(?:ое жиль[её]|ый рынок|ая недвижимость)|novostroy|yangi (?:uy|qurilish)/iu.test(text)
    && !/не\s+новостро/iu.test(text);
  if (secondary === newBuild) return null;
  return newBuild ? 'новостройки' : 'вторичка';
}

// Only rewrite our own footer. Keep the source channel's attribution and markup.
const footer = /\n\n#(?:\d{1,2}комнат[аы]?|новостройки|вторичка)@orient_luxury_uz(?: #(?:новостройки|вторичка)@orient_luxury_uz)?$/iu;

export function taggedListing(text, roomHint = null) {
  const body = text.replace(footer, '');
  const rooms = Number(roomHint) || detectRooms(body);
  const type = housingType(body);
  const tags = [];
  if (Number.isInteger(rooms) && rooms >= 1 && rooms <= 20) {
    const word = rooms === 1 ? 'комната' : rooms <= 4 ? 'комнаты' : 'комнат';
    tags.push('#' + rooms + word + '@orient_luxury_uz');
  }
  if (type) tags.push('#' + type + '@orient_luxury_uz');
  if (!tags.length) return text;
  const existing = new Set(body.toLowerCase().match(/#[\p{L}\p{N}_]+(?:@[a-z0-9_]+)?/gu));
  const missing = tags.filter(tag => !existing.has(tag) && !existing.has(tag.split('@')[0]));
  return missing.length ? body + '\n\n' + missing.join(' ') : body;
}

export function matchesChannel(post, channel) {
  const chat = post.chat;
  if (chat?.type !== 'channel') return false;
  const target = channel.toLowerCase();
  return String(chat.id) === target || (Boolean(chat.username) && '@' + chat.username.toLowerCase() === target);
}

export function channelEdit(post) {
  const chat = post.chat;
  const caption = typeof post.caption === 'string';
  const field = caption ? 'caption' : 'text';
  const entityField = caption ? 'caption_entities' : 'entities';
  const original = post[field];
  if (!original || /НЕДВИЖИМОСТЬ НА ВЫБОР|Объявление\s+\d+\s*↗/iu.test(original)) return null;
  const body = original.replace(footer, '');
  const listingSignal = /цена|м²|кв\.?\s*м|сдам|сда[еёю]|прода[еёюжм]|аренд|сотил|ijara|[\d ]\$|комнат\s*:/iu;
  if (!listingSignal.test(body) && !detectRooms(body)) return null;
  const updated = taggedListing(original);
  if (updated === original || [...updated].length > (caption ? 1024 : 4096)) return null;
  const entities = post[entityField] || [];
  // Telegram entity offsets use UTF-16 code units, like JS string.length.
  if (entities.some(e => e.offset + e.length > body.length && e.type !== 'hashtag' && e.type !== 'mention')) return null;
  const params = {
    chat_id: chat.id, message_id: post.message_id, [field]: updated,
    [entityField]: entities.filter(e => e.offset + e.length <= body.length),
  };
  if (post.reply_markup) params.reply_markup = post.reply_markup;
  if (caption && post.show_caption_above_media) params.show_caption_above_media = true;
  if (!caption && post.link_preview_options) params.link_preview_options = post.link_preview_options;
  return {method: caption ? 'editMessageCaption' : 'editMessageText', params};
}
