import { formatBand, searchUrl } from '../lib/picks.mjs';

// Entries use independent, rough shopping estimates in INR and USD.
const pools = [
  [/\b(coffee|espresso|barista|latte|caffeine)\b/i, [
    ['Pour-over coffee dripper', 'Makes their daily coffee a small ritual they can adjust to their taste.', 'Check which filter size it takes.', [250, 850], [8, 22]],
    ['Coffee tasting sampler', 'Lets them compare a few roasts without committing to a whole bag.', 'Check whether they use whole beans or ground coffee.', [300, 950], [8, 25]],
    ['Coffee cupping spoon', 'Makes it easier to compare aromas and flavors side by side.', 'Best for someone who already likes tasting different coffees.', [220, 650], [6, 16]],
  ]],
  [/\b(book\w*|read\w*|novel\w*|poetry|fiction)\b/i, [
    ['Clip-on reading light', 'Makes late-night reading easier without lighting up the whole room.', 'Check the clip fits thicker books.', [300, 850], [8, 20]],
    ['Page holder ring', 'Keeps a paperback open with one hand for more comfortable reading.', 'Choose a comfortable thumb opening.', [180, 550], [6, 15]],
    ['Fabric book sleeve', 'Protects the books they take along on a commute or holiday.', 'Check it fits the size they read most.', [250, 750], [8, 20]],
  ]],
  [/\b(music|vinyl|records?|audio|guitar|piano|singing|concert\w*)\b/i, [
    ['Pocket rhythm shaker', 'Gives them an easy way to play along with a favorite song.', 'Skip it if they prefer listening to playing.', [220, 650], [6, 16]],
    ['Music manuscript notebook', 'Gives song ideas and melodies a dedicated place to land.', 'Best if they write music by hand.', [180, 550], [5, 14]],
    ['Reusable concert earplugs', 'Makes loud shows more comfortable for someone who loves live music.', 'Check fit and the stated noise reduction.', [550, 1500], [13, 32]],
  ]],
  [/\b(fitness|gym|workout\w*|running|yoga|hiking)\b/i, [
    ['Stretching strap', 'Helps them settle into a post-workout stretch at their own pace.', 'Check the length and loop spacing.', [250, 700], [8, 17]],
    ['Running belt', 'Keeps keys and a phone close without weighing down their pockets.', 'Check the pouch fits their phone.', [400, 1000], [10, 25]],
    ['Massage ball', 'Gives them a simple tool for winding down after a workout.', 'Choose a firmness they find comfortable.', [220, 600], [6, 15]],
  ]],
  [/\b(cook\w*|food\w*|bak\w*|kitchen|recipe\w*|spice\w*)\b/i, [
    ['Small kitchen scale', 'Makes it easier to repeat the recipes they get just right.', 'Check which batteries it needs.', [400, 1100], [10, 27]],
    ['Silicone spatula set', 'Helps scrape every last bit of batter or sauce from the bowl.', 'Check the stated heat rating.', [200, 650], [6, 16]],
    ['Recipe card set', 'Gives favorite dishes a place to stay and an easy way to pass them on.', 'Works best if they like keeping recipes on paper.', [150, 450], [5, 13]],
  ]],
  [/\b(tech\w*|gadget\w*|computer\w*|phone\w*|electronic\w*)\b/i, [
    ['Fold-flat phone stand', 'Makes calls and hands-free viewing easier wherever they set up.', 'Check it fits their phone with its case on.', [220, 750], [7, 20]],
    ['Reusable cable ties', 'Tames the pile of charging cables on their desk or in their bag.', 'Check that the ties are long enough for thicker cables.', [140, 390], [5, 12]],
    ['Microfiber screen cleaning kit', 'Keeps the screens they use every day clear of fingerprints.', 'Follow the device maker’s cleaning guidance.', [180, 550], [6, 15]],
  ]],
  [/\b(art|craft\w*|paint\w*|draw\w*|sketch\w*|illustrat\w*)\b/i, [
    ['Pocket sketchbook', 'Makes it easy to catch little observations and ideas on the go.', 'Choose paper that suits their favorite medium.', [160, 600], [5, 16]],
    ['Blending stump set', 'Gives pencil and charcoal sketches a wider range of soft shading.', 'Best for graphite or charcoal work.', [120, 350], [4, 11]],
    ['Mini watercolor palette', 'Makes it easy to bring a few favorite colors outdoors.', 'Check whether the palette comes with paint.', [280, 850], [8, 22]],
  ]],
  [/\b(travel\w*|trip\w*|flights?|holidays?|backpack\w*)\b/i, [
    ['Packing cube set', 'Keeps outfits and laundry sorted when they live out of a suitcase.', 'Check the dimensions against their usual bag.', [400, 1250], [10, 28]],
    ['Luggage handle wrap', 'Makes a familiar-looking suitcase easier to spot at baggage claim.', 'Check it wraps securely around the handle.', [150, 440], [5, 13]],
    ['Foldable day bag', 'Gives them a light extra bag for outings and things picked up along the way.', 'Check the capacity and strap comfort.', [360, 950], [9, 24]],
  ]],
  [/\b(gam(?:e|es|er|ers|ing)|console|controller\w*|esports)\b/i, [
    ['Soft desk mat', 'Gives their gaming setup a clean surface for longer sessions.', 'Measure their desk before picking a size.', [300, 850], [8, 22]],
    ['Controller stand', 'Gives their controller a proper spot between games.', 'Check it supports their controller shape.', [280, 720], [8, 19]],
    ['Gaming headset hook', 'Keeps their headset within reach and frees up the desk.', 'Check how it attaches to their setup.', [230, 600], [7, 16]],
  ]],
  [/\b(skin\s?care|beauty|makeup|cosmetic\w*|scent\w*)\b/i, [
    ['Washable face cloth set', 'Adds a washable, everyday accessory to their skin care routine.', 'Check the fabric suits their skin.', [240, 700], [7, 18]],
    ['Countertop skincare headband', 'Keeps hair out of the way while they get ready or wash up.', 'Check the closure and size.', [180, 450], [5, 13]],
    ['Washable makeup bag', 'Keeps the products they already love together when they travel.', 'Check that it fits their tallest bottle.', [250, 760], [7, 20]],
  ]],
  [/\b(plant\w*|garden\w*|succulent\w*|botany|flowers?)\b/i, [
    ['Plant label set', 'Helps them keep seedlings and cuttings straight as the collection grows.', 'Check that the labels and ink can handle watering.', [140, 400], [5, 12]],
    ['Small watering can', 'Makes it easier to water indoor pots with a more precise pour.', 'Check its capacity and spout length.', [260, 790], [8, 21]],
    ['Plant propagation vase', 'Gives their cuttings a place to root where they can watch the growth.', 'Choose an opening that suits their cuttings.', [280, 810], [8, 22]],
  ]],
];

const everyday = [
  ['Foldable shopping tote', 'Fits into a pocket for the extra things they bring home.', 'Check the handle length and weight rating.', [180, 650], [6, 18]],
  ['Weekly planning pad', 'Gives busy weeks a clear, reusable rhythm with a fresh sheet each week.', 'Look for an undated layout.', [180, 580], [5, 16]],
  ['Pocket pencil case', 'Keeps small essentials together without taking up much space.', 'Check the length if they carry full-size pens.', [130, 460], [5, 13]],
  ['Cotton sleep mask', 'Makes it easier to get a little extra rest on bright mornings.', 'An adjustable strap makes the fit more forgiving.', [180, 650], [6, 18]],
  ['Mini jigsaw puzzle', 'Offers a small, screen-free break they can finish in an afternoon.', 'Check the piece count suits how much time they have.', [150, 500], [5, 15]],
  ['Pocket lint brush', 'Makes a quick tidy-up easier before a meeting or a night out.', 'Check what fabrics the brush can be used on.', [130, 450], [5, 13]],
];

const handmade = [
  ['Handwritten activity vouchers', 'Turns time together into a set of small plans they can look forward to.', 'Pick activities you can realistically do together.', [0, 45], [0, 1]],
  ['Origami decoration', 'Gives them a small decoration you can fold in a color they love.', 'Use paper you already have to keep costs down.', [0, 40], [0, 1]],
  ['Handwritten appreciation card', 'Makes the gift personal with one memory or detail you genuinely appreciate.', 'Keep the message comfortable for your relationship.', [0, 40], [0, 1]],
  ['Personalized printable calendar', 'Gives them a small calendar with dates or a color palette you picked for them.', 'Share a digital copy if printing would exceed the budget.', [0, 45], [0, 1]],
  ['Homemade paper garland', 'Adds a festive detail you can make using colors they already like.', 'Use scrap paper and materials you already have.', [0, 45], [0, 1]],
  ['Digital holiday postcard', 'Lets you design a small seasonal note around a memory the two of you share.', 'Use a photo only if they would be happy to receive it.', [0, 0], [0, 0]],
  ['Shared photo slideshow', 'Brings a few happy memories from the year together in one place.', 'Only include photos they would be comfortable receiving.', [0, 0], [0, 0]],
  ['A guided neighborhood walk', 'Turns an ordinary afternoon into a chance to discover somewhere new together.', 'Plan a route that fits their mobility and schedule.', [0, 0], [0, 0]],
  ['A virtual museum visit', 'Gives them the chance to explore a collection from wherever they are.', 'Check that the tour is free and works on their device.', [0, 0], [0, 0]],
  ['Personal voice recording', 'Lets them hear a story or a thank-you in a familiar voice.', 'Keep it short so it is easy to replay.', [0, 0], [0, 0]],
  ['Personal recommendation list', 'Gives them a handful of things you picked specifically for them to explore.', 'Keep the list short and add a reason for each idea.', [0, 0], [0, 0]],
];

const filler = new Set(['and', 'the', 'for', 'with', 'anything', 'that', 'gift', 'stuff',
  'they', 'them', 'their', 'doe', 'like', 'not', 'avoid', 'dont', 'don', 'but', 'only', 'already', 'have']);

function words(text) {
  return (text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).map((word) => word.replace(/s$/, ''));
}

export function overlapsDislikes(text, dislikes) {
  const itemWords = new Set(words(text));
  return words(dislikes).some((word) => word.length >= 3 && !filler.has(word) && itemWords.has(word));
}

function randomize(entries, random) {
  const result = entries.slice();
  for (let last = result.length - 1; last > 0; last -= 1) {
    const next = Math.floor(random() * (last + 1));
    [result[last], result[next]] = [result[next], result[last]];
  }
  return result;
}

export function curatedPicks({ likes, dislikes, budget, currency }, random = Math.random) {
  const matched = pools.filter(([category]) => category.test(likes) && !category.test(dislikes))
    .map(([, entries]) => randomize(entries, random));
  // Round-robin across matched interests first, so a single interest still
  // yields three relevant picks before generic everyday items fill in.
  const byInterest = [0, 1, 2].flatMap((index) => matched.map((entries) => entries[index]));
  const options = [...byInterest, ...randomize(everyday, random), ...randomize(handmade, random)];
  const available = options.filter(([name, why, , inr, usd]) => {
    const [min] = currency === 'INR' ? inr : usd;
    return min <= budget && !overlapsDislikes(`${name} ${why}`, dislikes);
  });
  const picks = available.slice(0, 3);
  if (picks.length < 3) return null;
  return picks.map(([name, why, risk, inr, usd]) => {
    const [min, max] = currency === 'INR' ? inr : usd;
    return { name, why, risk, priceBand: formatBand(min, Math.min(max, Math.floor(budget)), currency),
      searchUrl: searchUrl(name, currency) };
  });
}
