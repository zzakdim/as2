// Weekly trip: a themed mini-trip of 3 levels that changes every Monday (local time), the same for
// everyone that week. Themes rotate, and each week deals different categories and words from its
// theme, so a theme comes back fresh. Built in the browser like the daily puzzle, solver-checked.
(function (root) {
  const E = root.WordEngine || require('./engine');
  const G = root.LevelGen || require('./levelgen');
  const D = root.Daily || require('./daily');

  const c = (id, name, words, extra = {}) => ({ id, name, words, ...extra });
  const THEMES_EN = [
    { id: 'sports', name: 'Sports Day', cats: [
      c('ballgames', 'Ball Games', ['football', 'tennis', 'cricket', 'rugby', 'golf', 'volleyball', 'basketball', 'baseball', 'netball', 'handball']),
      c('trackfield', 'Track & Field', ['sprint', 'hurdles', 'long jump', 'high jump', 'pole vault', 'javelin', 'discus', 'shot put', 'relay', 'marathon']),
      c('pool', 'At the Pool', ['lane rope', 'goggles', 'swim cap', 'diving board', 'kickboard', 'armbands', 'lifeguard', 'deep end', 'flip-flops', 'locker']),
      c('sportsgear', 'Sports Gear', ['racket', 'bat', 'helmet', 'shin pads', 'whistle', 'stopwatch', 'mouthguard', 'gloves', 'cleats', 'net']),
      c('martial', 'Martial Arts', ['karate', 'judo', 'taekwondo', 'kung fu', 'aikido', 'jujitsu', 'kendo', 'sumo', 'capoeira', 'kickboxing'], { hard: true }),
      c('wintersports', 'Winter Sports', ['skiing', 'curling', 'luge', 'bobsleigh', 'biathlon', 'snowboarding', 'ice hockey', 'figure skating', 'ski jump', 'skeleton']),
      c('scorewords', 'Scoring Words', ['goal', 'try', 'ace', 'birdie', 'touchdown', 'home run', 'strike', 'love', 'deuce', 'wicket'], { hard: true }),
      c('sidelines', 'On the Sidelines', ['coach', 'referee', 'umpire', 'mascot', 'cheerleader', 'substitute', 'physio', 'linesman', 'scoreboard', 'water bottle']),
    ] },
    { id: 'pizza', name: 'Pizza Night', cats: [
      c('toppings', 'Pizza Toppings', ['pepperoni', 'mushroom', 'olive', 'anchovy', 'pineapple', 'ham', 'onion', 'jalapeño', 'sweetcorn', 'artichoke'], { clash: ['seasonings'] }),
      c('pasta', 'Pasta Shapes', ['spaghetti', 'penne', 'fusilli', 'farfalle', 'rigatoni', 'linguine', 'macaroni', 'orzo', 'tagliatelle', 'ravioli']),
      c('cheeses', 'Italian Cheeses', ['mozzarella', 'parmesan', 'ricotta', 'gorgonzola', 'mascarpone', 'pecorino', 'provolone', 'burrata', 'fontina', 'taleggio'], { hard: true }),
      c('dolci', 'Italian Desserts', ['tiramisu', 'gelato', 'cannoli', 'panna cotta', 'biscotti', 'affogato', 'zabaglione', 'panettone', 'cassata', 'semifreddo']),
      c('seasonings', 'Herbs & Seasonings', ['oregano', 'basil', 'garlic', 'rosemary', 'thyme', 'chili flakes', 'black pepper', 'sea salt', 'sage', 'parsley']),
      c('italycities', 'Italian Cities', ['Rome', 'Venice', 'Florence', 'Milan', 'Naples', 'Turin', 'Bologna', 'Verona', 'Pisa', 'Genoa']),
      c('pizzeria', 'In the Pizzeria', ['wood oven', 'pizza peel', 'dough ball', 'crust', 'slice', 'menu', 'pizza box', 'delivery', 'cutter wheel', 'apron']),
      c('coffee', 'Coffee Drinks', ['espresso', 'cappuccino', 'latte', 'macchiato', 'mocha', 'americano', 'ristretto', 'cortado', 'flat white', 'lungo'], { hard: true }),
    ] },
    { id: 'movies', name: 'Movie Night', cats: [
      c('genres', 'Film Genres', ['comedy', 'horror', 'western', 'thriller', 'musical', 'romance', 'documentary', 'sci-fi', 'fantasy', 'animation']),
      c('cinema', 'At the Cinema', ['ticket', 'usher', 'trailer', 'screen', 'aisle seat', '3D glasses', 'credits', 'intermission', 'projector', 'box office']),
      c('moviesnacks', 'Movie Snacks', ['popcorn', 'nachos', 'hot dog', 'pick and mix', 'soda', 'pretzel', 'licorice', 'chocolate', 'slushie', 'gummy bears']),
      c('filmjobs', 'Film Jobs', ['director', 'producer', 'editor', 'stunt double', 'extra', 'screenwriter', 'camera operator', 'makeup artist', 'composer', 'casting agent']),
      c('filmwords', 'Film Words', ['close-up', 'sequel', 'prequel', 'remake', 'cameo', 'plot twist', 'flashback', 'montage', 'blockbuster', 'cliffhanger'], { hard: true }),
      c('monsters', 'Monsters', ['vampire', 'werewolf', 'zombie', 'mummy', 'ghost', 'alien', 'kraken', 'yeti', 'banshee', 'goblin']),
      c('powers', 'Superpowers', ['flight', 'invisibility', 'telepathy', 'super strength', 'x-ray vision', 'teleporting', 'shape-shifting', 'time travel', 'super speed', 'healing']),
      c('directors', 'Film Directors', ['Hitchcock', 'Spielberg', 'Kubrick', 'Scorsese', 'Tarantino', 'Kurosawa', 'Fellini', 'Coppola', 'Nolan', 'Bergman'], { hard: true }),
    ] },
    { id: 'roadtrip', name: 'Road Trip', cats: [
      c('carparts', 'Car Parts', ['steering wheel', 'brake', 'clutch', 'wiper', 'headlight', 'bumper', 'mirror', 'seatbelt', 'horn', 'trunk']),
      c('roadsigns', 'Road Signs', ['stop', 'yield', 'detour', 'one way', 'no entry', 'speed limit', 'roundabout', 'dead end', 'school zone', 'merge']),
      c('cargames', 'Car Games', ['I spy', 'twenty questions', 'would you rather', 'punch buggy', 'alphabet game', 'license plates', 'rock paper scissors', 'sing-along', 'story chain', 'odd one out']),
      c('diner', 'Motel & Diner', ['milkshake', 'jukebox', 'booth', 'waffle', 'neon sign', 'vacancy', 'room key', 'ice machine', 'pancakes', 'tip jar']),
      c('states', 'US States', ['Texas', 'Ohio', 'Utah', 'Nevada', 'Oregon', 'Maine', 'Alaska', 'Idaho', 'Vermont', 'Kansas']),
      c('landmarks', 'American Landmarks', ['Grand Canyon', 'Niagara Falls', 'Mount Rushmore', 'Golden Gate Bridge', 'Yellowstone', 'Statue of Liberty', 'Hoover Dam', 'Space Needle', 'the Alamo', 'Gateway Arch'], { hard: true }),
      c('packing', 'Packing List', ['sunglasses', 'road map', 'phone charger', 'travel pillow', 'snacks', 'water bottle', 'blanket', 'playlist', 'sunscreen', 'first aid kit']),
      c('vehicles', 'Kinds of Vehicle', ['camper van', 'convertible', 'pickup truck', 'minivan', 'motorbike', 'hatchback', 'limousine', 'sedan', 'tractor', 'tow truck']),
    ] },
    { id: 'rainyday', name: 'Rainy Day In', cats: [
      c('boardgames', 'Board Games', ['chess', 'checkers', 'backgammon', 'dominoes', 'mahjong', 'go', 'ludo', 'snakes and ladders', 'mancala', "nine men's morris"]),
      c('cardgames', 'Card Games', ['snap', 'rummy', 'poker', 'bridge', 'solitaire', 'go fish', 'war', 'whist', 'blackjack', 'old maid']),
      c('crafts', 'Craft Supplies', ['glue', 'glitter', 'scissors', 'felt', 'pipe cleaner', 'googly eyes', 'ribbon', 'yarn', 'sequins', 'stickers']),
      c('rainwords', 'Rainy Words', ['drizzle', 'downpour', 'puddle', 'umbrella', 'raincoat', 'rain boots', 'thunder', 'mist', 'rainbow', 'gutter']),
      c('bakes', 'Things to Bake', ['cookies', 'brownies', 'banana bread', 'scones', 'cupcakes', 'flapjacks', 'muffins', 'shortbread', 'cinnamon rolls', 'apple pie']),
      c('puzzles', 'Puzzles', ['jigsaw', 'crossword', 'sudoku', 'word search', 'riddle', 'maze', 'rebus', 'anagram', 'logic grid', 'tangram']),
      c('blanket', 'Blanket Fort', ['pillow', 'duvet', 'fairy lights', 'cushion', 'flashlight', 'sleeping bag', 'beanbag', 'throw', 'hot water bottle', 'slippers']),
      c('authors', 'Classic Authors', ['Austen', 'Dickens', 'Tolstoy', 'Brontë', 'Twain', 'Orwell', 'Hemingway', 'Woolf', 'Steinbeck', 'Tolkien'], { hard: true }),
    ] },
    { id: 'camping', name: 'Camping Weekend', cats: [
      c('campgear', 'Campsite Gear', ['tent', 'lantern', 'camp stove', 'cooler', 'tent pegs', 'hammock', 'compass', 'pocketknife', 'mallet', 'groundsheet']),
      c('trees', 'Trees', ['oak', 'pine', 'birch', 'maple', 'willow', 'cedar', 'ash', 'spruce', 'elm', 'beech']),
      c('woodland', 'Woodland Animals', ['deer', 'fox', 'badger', 'squirrel', 'owl', 'hedgehog', 'raccoon', 'chipmunk', 'moose', 'beaver']),
      c('campfood', 'Campfire Food', ["s'mores", 'marshmallows', 'hot dogs', 'baked beans', 'foil potatoes', 'corn on the cob', 'chili', 'bannock', 'kebabs', 'pancakes']),
      c('knots', 'Knots', ['reef knot', 'bowline', 'clove hitch', 'sheet bend', 'figure eight', 'sheepshank', 'half hitch', 'slipknot', 'granny knot', 'timber hitch'], { hard: true }),
      c('nightsky', 'Night Sky', ['Big Dipper', 'Orion', 'North Star', 'Milky Way', 'full moon', 'shooting star', 'Venus', 'crescent', 'constellation', 'aurora']),
      c('trail', 'On the Trail', ['trailhead', 'switchback', 'summit', 'ridge', 'waterfall', 'creek', 'meadow', 'canyon', 'boulder', 'signpost']),
      c('bugs', 'Bugs', ['mosquito', 'ant', 'beetle', 'firefly', 'moth', 'dragonfly', 'tick', 'ladybug', 'cricket', 'grasshopper']),
    ] },
    { id: 'wedding', name: 'Wedding Season', cats: [
      c('weddingparty', 'Wedding Party', ['bride', 'groom', 'best man', 'bridesmaid', 'ring bearer', 'flower girl', 'usher', 'officiant', 'guest', 'photographer']),
      c('weddingthings', 'Wedding Things', ['veil', 'bouquet', 'wedding rings', 'wedding cake', 'confetti', 'garter', 'tiara', 'vows', 'first dance', 'toast']),
      c('anniversaries', 'Anniversary Gifts', ['paper', 'cotton', 'leather', 'tin', 'crystal', 'china', 'silver', 'pearl', 'ruby', 'gold'], { hard: true, clash: ['gems'] }),
      c('weddingflowers', 'Flowers', ['rose', 'peony', 'lily', 'tulip', 'orchid', 'daisy', 'carnation', 'freesia', 'hydrangea', 'gardenia']),
      c('dances', 'Dances', ['waltz', 'tango', 'foxtrot', 'salsa', 'cha-cha', 'swing', 'conga', 'rumba', 'polka', 'quickstep']),
      c('honeymoon', 'Honeymoon Spots', ['Paris', 'Bali', 'Maldives', 'Santorini', 'Hawaii', 'Venice', 'Fiji', 'Seychelles', 'Tahiti', 'Amalfi']),
      c('dress', 'Dress Words', ['lace', 'satin', 'silk', 'tulle', 'chiffon', 'sequin', 'train', 'bodice', 'corset', 'hem']),
      c('gems', 'Gemstones', ['diamond', 'sapphire', 'emerald', 'opal', 'amethyst', 'topaz', 'garnet', 'turquoise', 'aquamarine', 'jade']),
    ] },
    { id: 'world', name: 'Around the World', cats: [
      c('capitals', 'Capital Cities', ['Tokyo', 'Cairo', 'Lima', 'Oslo', 'Nairobi', 'Ottawa', 'Canberra', 'Madrid', 'Hanoi', 'Dublin'], { hard: true }),
      c('currencies', 'Currencies', ['dollar', 'euro', 'yen', 'pound', 'rupee', 'peso', 'franc', 'krona', 'rand', 'won'], { hard: true }),
      c('languages', 'Languages', ['Spanish', 'Swahili', 'Hindi', 'Mandarin', 'Portuguese', 'Arabic', 'Japanese', 'Tagalog', 'Welsh', 'Greek']),
      c('greetings', 'Greetings', ['hello', 'bonjour', 'hola', 'ciao', 'namaste', 'konnichiwa', 'jambo', 'aloha', "g'day", 'salaam']),
      c('dishes', 'World Dishes', ['sushi', 'paella', 'tacos', 'curry', 'pho', 'goulash', 'kimchi', 'pierogi', 'couscous', 'falafel']),
      c('rivers', 'Great Rivers', ['Nile', 'Amazon', 'Danube', 'Ganges', 'Thames', 'Yangtze', 'Mississippi', 'Rhine', 'Volga', 'Mekong'], { hard: true }),
      c('wonders', 'Wonders', ['Taj Mahal', 'Great Wall', 'Machu Picchu', 'Petra', 'Colosseum', 'Stonehenge', 'Acropolis', 'Angkor Wat', 'Eiffel Tower', 'Chichen Itza']),
      c('travel', 'Travel Things', ['passport', 'boarding pass', 'suitcase', 'visa', 'jet lag', 'customs', 'layover', 'souvenir', 'phrasebook', 'plug adapter']),
    ] },
    { id: 'gardenparty', name: 'Garden Party', cats: [
      c('lawngames', 'Lawn Games', ['croquet', 'boules', 'cornhole', 'ring toss', 'sack race', 'egg and spoon', 'badminton', 'frisbee', 'tug of war', 'horseshoes']),
      c('sandwiches', 'Sandwiches', ['cucumber', 'egg salad', 'BLT', 'club', 'coronation chicken', 'ham and mustard', 'smoked salmon', 'cheese and pickle', 'PB&J', 'Reuben']),
      c('summerdrinks', 'Summer Drinks', ['lemonade', 'iced tea', 'punch', 'elderflower cordial', 'sangria', 'spritzer', 'smoothie', 'mojito', 'root beer float', 'cold brew']),
      c('gardenbirds', 'Garden Birds', ['robin', 'blackbird', 'wren', 'sparrow', 'blue tit', 'finch', 'thrush', 'starling', 'magpie', 'woodpecker']),
      c('gardentools', 'Garden Tools', ['rake', 'spade', 'hoe', 'trowel', 'shears', 'watering can', 'wheelbarrow', 'hose', 'pruners', 'lawnmower']),
      c('partythings', 'Party Things', ['bunting', 'gazebo', 'picnic blanket', 'string lights', 'paper plates', 'cool box', 'parasol', 'deck chair', 'napkins', 'balloons']),
      c('berries', 'Berries', ['strawberry', 'raspberry', 'blueberry', 'blackberry', 'gooseberry', 'cranberry', 'elderberry', 'mulberry', 'redcurrant', 'boysenberry']),
      c('cottageflowers', 'Cottage Flowers', ['foxglove', 'hollyhock', 'lupin', 'delphinium', 'sweet pea', 'lavender', 'cosmos', 'snapdragon', 'larkspur', 'phlox'], { hard: true }),
    ] },
    { id: 'festival', name: 'Music Festival', cats: [
      c('instruments', 'Instruments', ['guitar', 'drums', 'bass', 'keyboard', 'violin', 'saxophone', 'trumpet', 'banjo', 'harmonica', 'ukulele']),
      c('musicgenres', 'Music Genres', ['rock', 'jazz', 'reggae', 'hip hop', 'country', 'punk', 'disco', 'folk', 'techno', 'blues']),
      c('festkit', 'Festival Kit', ['wristband', 'poncho', 'rain boots', 'face glitter', 'flag', 'earplugs', 'power bank', 'bucket hat', 'camp chair', 'sunscreen']),
      c('onstage', 'On Stage', ['microphone', 'amplifier', 'setlist', 'spotlight', 'encore', 'roadie', 'soundcheck', 'headliner', 'backstage', 'fog machine']),
      c('musicwords', 'Music Words', ['tempo', 'chorus', 'verse', 'bridge', 'riff', 'harmony', 'melody', 'octave', 'crescendo', 'falsetto'], { hard: true }),
      c('dancemoves', 'Dance Moves', ['moonwalk', 'the robot', 'the twist', 'the floss', 'the worm', 'shuffle', 'running man', 'the sprinkler', 'the dab', 'headbang']),
      c('festfood', 'Festival Food', ['burrito', 'noodles', 'churros', 'falafel wrap', 'pizza slice', 'fries', 'doughnut', 'crepes', 'bao', 'corn dog']),
      c('composers', 'Composers', ['Mozart', 'Bach', 'Beethoven', 'Chopin', 'Vivaldi', 'Handel', 'Haydn', 'Brahms', 'Verdi', 'Puccini'], { hard: true }),
    ] },
    { id: 'school', name: 'Back to School', cats: [
      c('subjects', 'School Subjects', ['math', 'history', 'science', 'art', 'music', 'geography', 'English', 'biology', 'chemistry', 'PE']),
      c('pencilcase', 'Pencil Case', ['pencil', 'eraser', 'ruler', 'sharpener', 'highlighter', 'pen', 'glue stick', 'protractor', 'compass', 'calculator']),
      c('schoolplaces', 'Around School', ['classroom', 'library', 'gym', 'cafeteria', 'playground', 'hall', 'office', 'lab', 'locker room', 'staff room']),
      c('schoolpeople', 'School People', ['teacher', 'principal', 'janitor', 'nurse', 'coach', 'librarian', 'counselor', 'student', 'substitute', 'crossing guard']),
      c('shapes', 'Shapes', ['circle', 'square', 'triangle', 'hexagon', 'oval', 'pentagon', 'rhombus', 'octagon', 'trapezoid', 'star']),
      c('grammar', 'Grammar Words', ['noun', 'verb', 'adjective', 'adverb', 'pronoun', 'preposition', 'conjunction', 'syllable', 'comma', 'apostrophe'], { hard: true }),
      c('solarsystem', 'Solar System', ['Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Neptune', 'Sun', 'Moon', 'asteroid', 'comet']),
      c('lunchbox', 'Lunchbox', ['sandwich', 'apple', 'juice box', 'crackers', 'yogurt', 'carrot sticks', 'granola bar', 'cheese stick', 'grapes', 'cookie']),
    ] },
    { id: 'petshow', name: 'Pet Show', cats: [
      c('dogbreeds', 'Dog Breeds', ['poodle', 'beagle', 'labrador', 'dachshund', 'collie', 'pug', 'corgi', 'husky', 'terrier', 'boxer']),
      c('catbreeds', 'Cat Breeds', ['Siamese', 'Persian', 'Maine Coon', 'Sphynx', 'Bengal', 'Ragdoll', 'Burmese', 'Manx', 'Abyssinian', 'Russian Blue'], { hard: true }),
      c('petsupplies', 'Pet Supplies', ['leash', 'collar', 'kibble', 'litter box', 'scratching post', 'chew toy', 'fish bowl', 'hamster wheel', 'pet bed', 'grooming brush']),
      c('smallpets', 'Small Pets', ['hamster', 'gerbil', 'guinea pig', 'ferret', 'mouse', 'chinchilla', 'rat', 'hedgehog', 'degu', 'sugar glider']),
      c('petnames', 'Pet Names', ['Max', 'Bella', 'Luna', 'Charlie', 'Daisy', 'Milo', 'Coco', 'Buddy', 'Rocky', 'Lola']),
      c('tricks', 'Tricks', ['sit', 'stay', 'roll over', 'fetch', 'shake paws', 'play dead', 'beg', 'spin', 'high five', 'heel']),
      c('farm', 'Farm Animals', ['cow', 'sheep', 'goat', 'pig', 'horse', 'donkey', 'chicken', 'duck', 'llama', 'alpaca']),
      c('petbirds', 'Pet Birds', ['parrot', 'budgie', 'canary', 'cockatiel', 'lovebird', 'zebra finch', 'cockatoo', 'macaw', 'parakeet', 'myna'], { hard: true }),
    ] },
  ];
  // another language's themes (weekly_es.js sets them when the game runs in Spanish)
  const THEMES = root.KINDRED_WEEKLY_THEMES || THEMES_EN;
  // clashes go both ways
  for (const t of THEMES) for (const k of t.cats) for (const o of k.clash || []) {
    const other = t.cats.find((x) => x.id === o);
    if (other && !(other.clash || []).includes(k.id)) other.clash = [...(other.clash || []), k.id];
  }

  // the Monday that starts the week holding `d`, as a day key; weeks count from a fixed Monday
  const weekKey = (d = new Date()) => D.dayKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7)));
  const weekNumber = (key) => Math.round((D.dayNumber(key) - D.dayNumber('2026-12-28')) / 7);
  const themeFor = (key) => { const w = weekNumber(key); return THEMES[((w % THEMES.length) + THEMES.length) % THEMES.length]; };
  // three steps up: a warm-up, a middle and a harder finish (mid-campaign rules, like the daily)
  const STEPS = [[12, 20], [21, 25], [32, 30]];
  const LEVELS = STEPS.length;

  const cache = {};
  function level(key = weekKey(), i = 0) {
    const id = key + '#' + i;
    if (cache[id]) return cache[id];
    const t = themeFor(key), w = weekNumber(key);
    const rng = E.rngFrom((w + 1000) * 2246822519);
    const used = {};
    // the earlier steps of this week take their categories first, so the three levels differ
    let out = null;
    for (let s = 0; s <= i; s++) {
      const [si, n] = STEPS[s];
      const sp = G.spec(si, 60);
      for (let attempt = 0; attempt < 6 && !out; attempt++) {
        const chosen = G.pickWords(G.pickCats(t, sp.cats, used, rng, n), sp.sizes, rng, n);
        if (s < i) break; // only the categories matter for the earlier steps
        const best = G.bestDeal(chosen, sp, (w + 1000) * 1000 + s * 100 + attempt * 20, 20, 40000);
        if (best) out = { n: 'weekly', weekly: key, step: i, theme: t.id, themeName: t.name, ...best.lvl };
      }
    }
    return (cache[id] = out);
  }

  const ready = (key, i) => !!cache[key + '#' + i];
  const api = { THEMES, LEVELS, weekKey, weekNumber, themeFor, level, ready };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Weekly = api;
})(typeof window !== 'undefined' ? window : globalThis);
