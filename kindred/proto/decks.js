// Category decks, grouped into chapters ("trips"). Every level draws its categories from its chapter.
//
// Each category: id (stable, never reuse), name (fits on a card), words (8+; a level uses a subset).
// `clash` lists category ids that must never share a level with this one, because a word could
// reasonably belong to both (e.g. Fish vs Sea Creatures). Identical words in two categories are
// caught automatically by the generator; `clash` is for the near-misses a machine can't see.
// Rules for writing words: common, unambiguous, at most 11 letters, no brand names.
(function (root) {
  const CHAPTERS = [
    {
      id: 'seaside',
      name: 'Seaside Town',
      cats: [
        { id: 'beach', name: 'At the Beach', words: ['sand', 'towel', 'bucket', 'spade', 'umbrella', 'sunscreen', 'flip-flops', 'sandcastle', 'deckchair', 'windbreak'] },
        { id: 'seacreatures', name: 'Sea Creatures', words: ['crab', 'starfish', 'octopus', 'jellyfish', 'seal', 'dolphin', 'lobster', 'shrimp', 'squid', 'seahorse'], clash: ['fish'] },
        { id: 'icecream', name: 'Ice Cream', words: ['vanilla', 'chocolate', 'strawberry', 'mint chip', 'pistachio', 'caramel', 'rum raisin', 'butter pecan', 'rocky road', 'neapolitan'] },
        { id: 'boats', name: 'Boats', words: ['canoe', 'yacht', 'ferry', 'kayak', 'rowboat', 'sailboat', 'tugboat', 'dinghy', 'raft', 'gondola'] },
        { id: 'weather', name: 'Weather', words: ['sunny', 'rainy', 'windy', 'foggy', 'cloudy', 'stormy', 'misty', 'drizzle', 'breezy', 'humid'] },
        { id: 'seabirds', name: 'Birds', words: ['gull', 'pelican', 'puffin', 'heron', 'sparrow', 'robin', 'owl', 'eagle', 'crow', 'swan'] },
        { id: 'blues', name: 'Shades of Blue', words: ['navy', 'teal', 'azure', 'cobalt', 'sky', 'indigo', 'cyan', 'sapphire', 'turquoise', 'denim'] },
        { id: 'fish', name: 'Fish', words: ['cod', 'tuna', 'salmon', 'trout', 'haddock', 'sardine', 'mackerel', 'herring', 'halibut', 'anchovy'], clash: ['seacreatures'] },
        { id: 'snacks', name: 'Seaside Snacks', words: ['fries', 'cotton candy', 'popcorn', 'pretzel', 'hot dog', 'donut', 'fudge', 'taffy', 'corn dog', 'churro'] },
        { id: 'fair', name: 'At the Fair', words: ['carousel', 'big wheel', 'bumper cars', 'coaster', 'ring toss', 'arcade', 'prize', 'ticket', 'balloon', 'hook a duck'] },
        { id: 'swim', name: 'Swim Bag', words: ['swimsuit', 'trunks', 'goggles', 'snorkel', 'flippers', 'wetsuit', 'swim cap', 'sarong', 'armbands', 'beach bag'], clash: ['beach'] },
        { id: 'shells', name: 'Shells', words: ['clam', 'oyster', 'mussel', 'scallop', 'cockle', 'whelk', 'limpet', 'conch', 'cowrie', 'periwinkle'], clash: ['seacreatures'] },
        { id: 'harbor', name: 'In the Harbor', words: ['anchor', 'buoy', 'lighthouse', 'jetty', 'crane', 'net', 'rope', 'mast', 'dock', 'pier'] },
        { id: 'postcard', name: 'On a Postcard', words: ['stamp', 'address', 'greeting', 'picture', 'postmark', 'signature', 'message', 'zip code', 'airmail', 'wish'] },
      ],
    },
    {
      id: 'kitchen',
      name: "Grandma's Kitchen",
      cats: [
        { id: 'herbs', name: 'Herbs', words: ['basil', 'parsley', 'thyme', 'rosemary', 'sage', 'dill', 'oregano', 'chives', 'tarragon', 'coriander'] },
        { id: 'baking', name: 'Baking Cupboard', words: ['flour', 'sugar', 'butter', 'eggs', 'yeast', 'baking soda', 'vanilla', 'cocoa', 'milk', 'icing'] },
        { id: 'utensils', name: 'Utensils', words: ['whisk', 'ladle', 'spatula', 'tongs', 'peeler', 'grater', 'sieve', 'rolling pin', 'colander', 'masher'] },
        { id: 'pans', name: 'Pots & Pans', words: ['skillet', 'wok', 'saucepan', 'stockpot', 'casserole', 'roasting pan', 'frying pan', 'griddle', 'dutch oven', 'steamer'] },
        { id: 'veg', name: 'Vegetables', words: ['carrot', 'potato', 'onion', 'leek', 'cabbage', 'pea', 'turnip', 'parsnip', 'broccoli', 'celery'] },
        { id: 'fruit', name: 'Fruit', words: ['apple', 'pear', 'plum', 'cherry', 'peach', 'banana', 'orange', 'lemon', 'apricot', 'grape'] },
        { id: 'breakfast', name: 'Breakfast', words: ['porridge', 'toast', 'pancakes', 'waffles', 'cereal', 'bacon', 'omelet', 'muffin', 'granola', 'crumpet'] },
        { id: 'pasta', name: 'Pasta Shapes', words: ['penne', 'fusilli', 'spaghetti', 'macaroni', 'farfalle', 'lasagna', 'ravioli', 'linguine', 'rigatoni', 'orzo'] },
        { id: 'spices', name: 'Spices', words: ['cinnamon', 'nutmeg', 'paprika', 'cumin', 'ginger', 'clove', 'turmeric', 'pepper', 'saffron', 'cardamom'], clash: ['herbs'] },
        { id: 'cheese', name: 'Cheeses', words: ['cheddar', 'brie', 'feta', 'gouda', 'stilton', 'mozzarella', 'parmesan', 'ricotta', 'camembert', 'edam'] },
        { id: 'soups', name: 'Soups', words: ['ramen', 'minestrone', 'chowder', 'gazpacho', 'broth', 'bisque', 'borscht', 'miso', 'goulash', 'consomme'] },
        { id: 'bread', name: 'Breads', words: ['bagel', 'baguette', 'brioche', 'ciabatta', 'focaccia', 'pita', 'rye', 'sourdough', 'naan', 'bun'], clash: ['breakfast'] },
        { id: 'desserts', name: 'Desserts', words: ['trifle', 'pudding', 'pie', 'tart', 'crumble', 'custard', 'mousse', 'sundae', 'jelly', 'cobbler'] },
        { id: 'teas', name: 'In the Teapot', words: ['earl grey', 'green', 'chamomile', 'jasmine', 'oolong', 'darjeeling', 'rooibos', 'peppermint', 'assam', 'chai'] },
        { id: 'french', name: 'French Cooking Terms', words: ['saute', 'flambe', 'julienne', 'roux', 'puree', 'braise', 'confit', 'coulis', 'bechamel', 'mirepoix'] },
        { id: 'japanese', name: 'Japanese Dishes', words: ['sushi', 'tempura', 'udon', 'soba', 'edamame', 'gyoza', 'mochi', 'wasabi', 'teriyaki', 'onigiri'], clash: ['soups'] },
        { id: 'cocktails', name: 'Cocktails', words: ['mojito', 'martini', 'negroni', 'daiquiri', 'margarita', 'manhattan', 'sidecar', 'gimlet', 'bellini', 'sazerac'] },
        { id: 'measures', name: 'Measures', words: ['tablespoon', 'ounce', 'pint', 'quart', 'gallon', 'gram', 'pinch', 'litre', 'pound', 'cupful'], clash: ['utensils'] },
      ],
    },
    {
      id: 'library',
      name: 'The Old Library',
      cats: [
        { id: 'genres', name: 'Book Genres', words: ['mystery', 'romance', 'thriller', 'poetry', 'fantasy', 'horror', 'western', 'biography', 'memoir', 'sci-fi'] },
        { id: 'punct', name: 'Punctuation', words: ['comma', 'period', 'colon', 'semicolon', 'hyphen', 'dash', 'apostrophe', 'ellipsis', 'bracket', 'question mark'] },
        { id: 'shakespeare', name: 'Shakespeare Plays', words: ['Hamlet', 'Macbeth', 'Othello', 'King Lear', 'The Tempest', 'Twelfth Night', 'Coriolanus', 'Cymbeline', 'Pericles', 'Henry V'] },
        { id: 'greekgods', name: 'Greek Gods', words: ['Zeus', 'Hera', 'Athena', 'Apollo', 'Ares', 'Hermes', 'Poseidon', 'Hades', 'Artemis', 'Demeter'] },
        { id: 'planets', name: 'Planets', words: ['Mercury', 'Venus', 'Earth', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune'] },
        { id: 'myth', name: 'Mythical Beasts', words: ['dragon', 'unicorn', 'griffin', 'phoenix', 'mermaid', 'centaur', 'troll', 'goblin', 'ogre', 'kraken'] },
        { id: 'writing', name: 'Writing Tools', words: ['pen', 'pencil', 'quill', 'ink', 'crayon', 'chalk', 'marker', 'typewriter', 'eraser', 'notebook'] },
        { id: 'chess', name: 'Chess', words: ['king', 'queen', 'rook', 'bishop', 'knight', 'pawn', 'checkmate', 'castling'] },
        { id: 'painters', name: 'Painters', words: ['Monet', 'Picasso', 'Van Gogh', 'Rembrandt', 'Vermeer', 'Degas', 'Renoir', 'Matisse', 'Cezanne', 'Turner'] },
        { id: 'composers', name: 'Composers', words: ['Bach', 'Mozart', 'Beethoven', 'Chopin', 'Vivaldi', 'Handel', 'Brahms', 'Haydn', 'Schubert', 'Verdi'] },
        { id: 'instruments', name: 'Instruments', words: ['violin', 'cello', 'flute', 'oboe', 'harp', 'trumpet', 'piano', 'clarinet', 'bassoon', 'tuba'] },
        { id: 'library', name: 'In a Library', words: ['shelf', 'catalog', 'librarian', 'reading lamp', 'bookmark', 'atlas', 'archive', 'index', 'due date', 'quiet sign'] },
        { id: 'languages', name: 'Languages', words: ['French', 'German', 'Spanish', 'Italian', 'Greek', 'Latin', 'Dutch', 'Polish', 'Swedish', 'Japanese'] },
        { id: 'tales', name: 'Fairy Tales', words: ['Cinderella', 'Rapunzel', 'Snow White', 'Rumpelstiltskin', 'Thumbelina', 'Goldilocks', 'Pinocchio', 'Little Red', 'Hansel', 'Puss in Boots'], clash: ['myth'] },
        { id: 'philosophers', name: 'Philosophers', words: ['Plato', 'Socrates', 'Kant', 'Hume', 'Locke', 'Hegel', 'Descartes', 'Spinoza', 'Nietzsche', 'Aristotle'] },
        { id: 'muses', name: 'The Nine Muses', words: ['Calliope', 'Clio', 'Erato', 'Euterpe', 'Melpomene', 'Polyhymnia', 'Terpsichore', 'Thalia', 'Urania'], clash: ['greekgods', 'myth'] },
        { id: 'dickens', name: 'Dickens Characters', words: ['Pip', 'Scrooge', 'Fagin', 'Magwitch', 'Micawber', 'Havisham', 'Pickwick', 'Uriah Heep', 'Estella', 'Tiny Tim'] },
        { id: 'latin', name: 'Latin Phrases', words: ['carpe diem', 'ad hoc', 'et cetera', 'status quo', 'alter ego', 'bona fide', 'de facto', 'per se', 'vice versa', 'ad nauseam'], clash: ['languages'] },
      ],
    },
    {
      id: 'garden',
      name: 'Country Garden',
      cats: [
        { id: 'flowers', name: 'Flowers', words: ['rose', 'tulip', 'daisy', 'lily', 'poppy', 'daffodil', 'iris', 'orchid', 'peony', 'sunflower'] },
        { id: 'trees', name: 'Trees', words: ['oak', 'ash', 'birch', 'willow', 'maple', 'elm', 'beech', 'pine', 'cedar', 'chestnut'] },
        { id: 'tools', name: 'Garden Tools', words: ['rake', 'hoe', 'trowel', 'shears', 'shovel', 'pitchfork', 'wheelbarrow', 'hose', 'watering can', 'secateurs'] },
        { id: 'bugs', name: 'Creepy Crawlies', words: ['beetle', 'ant', 'ladybug', 'caterpillar', 'snail', 'slug', 'worm', 'spider', 'centipede', 'earwig'], clash: ['flyers'] },
        { id: 'flyers', name: 'Things with Wings', words: ['bee', 'wasp', 'butterfly', 'moth', 'dragonfly', 'bat', 'gnat', 'hornet', 'mosquito', 'cricket'], clash: ['bugs', 'gardenbirds'] },
        { id: 'farm', name: 'Farm Animals', words: ['cow', 'pig', 'sheep', 'goat', 'horse', 'donkey', 'hen', 'goose', 'turkey', 'llama'], clash: ['babies'] },
        { id: 'babies', name: 'Baby Animals', words: ['calf', 'foal', 'lamb', 'piglet', 'chick', 'duckling', 'kitten', 'puppy', 'cub', 'gosling'], clash: ['farm'] },
        { id: 'berries', name: 'Berries', words: ['strawberry', 'raspberry', 'blueberry', 'blackberry', 'gooseberry', 'cranberry', 'elderberry', 'mulberry', 'currant', 'boysenberry'] },
        { id: 'gardenbirds', name: 'Garden Birds', words: ['robin', 'wren', 'blackbird', 'finch', 'thrush', 'starling', 'magpie', 'blue tit', 'jay', 'woodpecker'], clash: ['flyers'] },
        { id: 'greens', name: 'Shades of Green', words: ['emerald', 'lime', 'olive', 'jade', 'forest', 'moss', 'mint', 'pea', 'sage', 'pistachio'] },
        { id: 'seasons', name: 'Seasons & Months', words: ['spring', 'summer', 'autumn', 'winter', 'April', 'May', 'June', 'July', 'October', 'March'] },
        { id: 'shed', name: 'In the Shed', words: ['ladder', 'toolbox', 'bicycle', 'paint tin', 'flowerpot', 'twine', 'seed packet', 'cobweb', 'workbench', 'lantern'], clash: ['tools'] },
        { id: 'veggarden', name: 'Veg Patch', words: ['runner bean', 'courgette', 'pumpkin', 'radish', 'beetroot', 'lettuce', 'spinach', 'kale', 'marrow', 'squash'] },
        { id: 'pond', name: 'By the Pond', words: ['frog', 'toad', 'newt', 'duck', 'lily pad', 'reed', 'tadpole', 'heron', 'moorhen', 'pondweed'], clash: ['gardenbirds'] },
        { id: 'mushrooms', name: 'Mushrooms', words: ['chanterelle', 'porcini', 'morel', 'shiitake', 'truffle', 'enoki', 'puffball', 'portobello', 'chestnut', 'oyster'], clash: ['trees'] },
        { id: 'border', name: 'Border Plants', words: ['delphinium', 'foxglove', 'hollyhock', 'lupin', 'salvia', 'phlox', 'astilbe', 'verbena', 'aster', 'larkspur'], clash: ['flowers'] },
        { id: 'apples', name: 'Apple Varieties', words: ['Bramley', 'Gala', 'Fuji', 'Braeburn', 'Cox', 'Jazz', 'Honeycrisp', 'Pink Lady', 'Russet', 'McIntosh'] },
        { id: 'wildflowers', name: 'Wildflowers', words: ['cowslip', 'bluebell', 'primrose', 'harebell', 'campion', 'buttercup', 'celandine', 'speedwell', 'meadowsweet', 'yarrow'], clash: ['flowers', 'border'] },
        { id: 'cereals', name: 'Cereal Crops', words: ['barley', 'oats', 'wheat', 'millet', 'sorghum', 'spelt', 'maize', 'buckwheat', 'teff', 'triticale'] },
        { id: 'raptors', name: 'Birds of Prey', words: ['kestrel', 'falcon', 'buzzard', 'osprey', 'harrier', 'merlin', 'hawk', 'kite', 'eagle', 'sparrowhawk'], clash: ['gardenbirds', 'flyers'] },
      ],
    },
    {
      id: 'lodge',
      name: 'Mountain Lodge',
      cats: [
        { id: 'hotdrinks', name: 'Hot Drinks', words: ['cocoa', 'cider', 'coffee', 'mulled wine', 'eggnog', 'toddy', 'latte', 'tea', 'broth', 'glogg'] },
        { id: 'winterwear', name: 'Winter Wear', words: ['scarf', 'mittens', 'beanie', 'parka', 'earmuffs', 'thermals', 'gloves', 'balaclava', 'fleece', 'snow boots'] },
        { id: 'snowsports', name: 'Snow Sports', words: ['skiing', 'sledding', 'snowboard', 'curling', 'biathlon', 'slalom', 'luge', 'bobsleigh', 'ice hockey', 'ski jump'] },
        { id: 'forest', name: 'Forest Animals', words: ['moose', 'elk', 'bear', 'wolf', 'beaver', 'fox', 'badger', 'deer', 'marmot', 'chipmunk'] },
        { id: 'camping', name: 'Camping Gear', words: ['tent', 'lantern', 'compass', 'sleeping bag', 'camp stove', 'flask', 'map', 'rope', 'torch', 'penknife'] },
        { id: 'fireside', name: 'By the Fire', words: ['logs', 'kindling', 'poker', 'bellows', 'embers', 'hearth', 'chimney', 'matches', 'grate', 'ashes'] },
        { id: 'gamesnight', name: 'Games Night', words: ['checkers', 'backgammon', 'dominoes', 'ludo', 'mahjong', 'bingo', 'charades', 'jigsaw', 'mancala', 'darts'] },
        { id: 'peaks', name: 'Up the Mountain', words: ['peak', 'summit', 'ridge', 'glacier', 'crag', 'scree', 'avalanche', 'cliff', 'snowline', 'crevasse'] },
        { id: 'cabin', name: 'Cabin Furniture', words: ['rocking chair', 'bunk bed', 'quilt', 'rug', 'stool', 'dresser', 'bench', 'footstool', 'armchair', 'blanket box'] },
        { id: 'knitting', name: 'Knitting Basket', words: ['needles', 'yarn', 'stitch', 'purl', 'cable', 'skein', 'pattern', 'wool', 'cast on', 'mohair'] },
        { id: 'cardgames', name: 'Card Games', words: ['poker', 'rummy', 'snap', 'bridge', 'whist', 'cribbage', 'canasta', 'gin', 'euchre', 'patience'] },
        { id: 'stars', name: 'Constellations', words: ['Orion', 'Cassiopeia', 'Pegasus', 'Draco', 'Lyra', 'Cygnus', 'Perseus', 'Andromeda', 'Taurus', 'Ursa Major'] },
        { id: 'gems', name: 'Gemstones', words: ['ruby', 'emerald', 'garnet', 'topaz', 'opal', 'amethyst', 'jade', 'onyx', 'peridot', 'sapphire'] },
        { id: 'knots', name: 'Knots', words: ['bowline', 'reef knot', 'clove hitch', 'sheepshank', 'half hitch', 'granny knot', 'slipknot', 'sheet bend', 'timber hitch', 'figure eight'] },
        { id: 'ranges', name: 'Mountain Ranges', words: ['Alps', 'Andes', 'Rockies', 'Himalayas', 'Pyrenees', 'Urals', 'Dolomites', 'Carpathians', 'Apennines', 'Cascades'], clash: ['peaks'] },
        { id: 'alpine', name: 'Alpine Flowers', words: ['edelweiss', 'gentian', 'saxifrage', 'alpenrose', 'crocus', 'pasqueflower', 'soldanella', 'moss campion', 'arnica', 'globeflower'] },
      ],
    },
    {
      id: 'market',
      name: 'Market Square',
      cats: [
        { id: 'shopkeepers', name: 'Shopkeepers', words: ['baker', 'butcher', 'florist', 'grocer', 'chemist', 'cobbler', 'tailor', 'barber', 'jeweller', 'stationer'] },
        { id: 'streetfood', name: 'Street Food', words: ['taco', 'falafel', 'kebab', 'crepe', 'samosa', 'burrito', 'dumpling', 'arepa', 'empanada', 'bao'] },
        { id: 'hats', name: 'Hats', words: ['beret', 'fedora', 'bowler', 'trilby', 'stetson', 'panama', 'bonnet', 'turban', 'sombrero', 'top hat'] },
        { id: 'shoes', name: 'Shoes', words: ['loafer', 'sandal', 'clog', 'brogue', 'slipper', 'sneaker', 'moccasin', 'mule', 'wedge', 'espadrille'] },
        { id: 'exotic', name: 'Exotic Fruit', words: ['mango', 'papaya', 'lychee', 'guava', 'kiwi', 'durian', 'passion fruit', 'starfruit', 'pomelo', 'rambutan'] },
        { id: 'coffee', name: 'Coffee Orders', words: ['espresso', 'mocha', 'cappuccino', 'americano', 'macchiato', 'flat white', 'cortado', 'ristretto', 'affogato', 'latte'] },
        { id: 'clock', name: 'Telling Time', words: ['hour', 'minute', 'second', 'dial', 'chime', 'pendulum', 'noon', 'midnight', 'hand', 'tick'] },
        { id: 'jewellery', name: 'Jewellery', words: ['ring', 'brooch', 'locket', 'bangle', 'necklace', 'earring', 'pendant', 'tiara', 'anklet', 'cufflink'] },
        { id: 'stall', name: 'At a Stall', words: ['awning', 'crate', 'scales', 'price tag', 'basket', 'till', 'receipt', 'bargain', 'change', 'paper bag'] },
        { id: 'busk', name: 'Street Band', words: ['banjo', 'accordion', 'fiddle', 'harmonica', 'ukulele', 'drum', 'guitar', 'tambourine', 'kazoo', 'saxophone'] },
        { id: 'reds', name: 'Shades of Red', words: ['crimson', 'scarlet', 'ruby', 'maroon', 'burgundy', 'vermilion', 'carmine', 'claret', 'cerise', 'brick'] },
        { id: 'fabrics', name: 'Fabrics', words: ['calico', 'gingham', 'tweed', 'denim', 'velvet', 'linen', 'chiffon', 'corduroy', 'muslin', 'satin'] },
        { id: 'currencies', name: 'Currencies', words: ['euro', 'yen', 'rupee', 'peso', 'franc', 'krona', 'rand', 'dinar', 'baht', 'zloty'] },
        { id: 'oldtrades', name: 'Old Trades', words: ['cooper', 'fletcher', 'chandler', 'wheelwright', 'tanner', 'thatcher', 'mason', 'weaver', 'farrier', 'cutler'], clash: ['shopkeepers'] },
        { id: 'coins', name: 'Old Coins', words: ['farthing', 'shilling', 'sixpence', 'guinea', 'florin', 'doubloon', 'ducat', 'groat', 'sovereign', 'thaler'], clash: ['currencies'] },
        { id: 'cheesemkt', name: 'Cheese Counter', words: ['manchego', 'halloumi', 'gruyere', 'emmental', 'roquefort', 'taleggio', 'pecorino', 'raclette', 'comte', 'havarti'] },
      ],
    },
    {
      id: 'train',
      name: 'The Night Train',
      cats: [
        { id: 'luggage', name: 'Luggage', words: ['suitcase', 'trunk', 'holdall', 'satchel', 'rucksack', 'duffel bag', 'valise', 'briefcase', 'hatbox', 'carpet bag'] },
        { id: 'station', name: 'At the Station', words: ['platform', 'ticket', 'timetable', 'porter', 'whistle', 'signal', 'kiosk', 'waiting room', 'turnstile', 'guard'] },
        { id: 'sleeper', name: 'Sleeper Cabin', words: ['pillow', 'bunk', 'curtain', 'blanket', 'reading lamp', 'washbasin', 'ladder', 'night light', 'slippers', 'alarm'] },
        { id: 'trainsnacks', name: 'Trip Snacks', words: ['sandwich', 'crisps', 'apple', 'flapjack', 'trail mix', 'chocolate', 'biscuits', 'pork pie', 'pretzels', 'grapes'] },
        { id: 'window', name: 'Out the Window', words: ['field', 'barn', 'windmill', 'tunnel', 'bridge', 'village', 'castle', 'church', 'meadow', 'canal'] },
        { id: 'countries', name: 'Countries', words: ['France', 'Peru', 'Kenya', 'Chile', 'Norway', 'Egypt', 'Japan', 'Brazil', 'Canada', 'Greece'] },
        { id: 'wallet', name: 'In a Wallet', words: ['coins', 'receipt', 'photo', 'banknote', 'library card', 'stamps', 'voucher', 'IOU', 'lottery slip', 'bus pass'] },
        { id: 'pastimes', name: 'Passing the Time', words: ['crossword', 'sudoku', 'knitting', 'novel', 'nap', 'daydream', 'journal', 'sketching', 'podcast', 'chatting'] },
        { id: 'capitals', name: 'Capital Cities', words: ['Paris', 'Lima', 'Nairobi', 'Santiago', 'Oslo', 'Cairo', 'Tokyo', 'Ottawa', 'Canberra', 'Athens'] },
        { id: 'rivers', name: 'Rivers', words: ['Danube', 'Rhine', 'Volga', 'Seine', 'Thames', 'Nile', 'Amazon', 'Ganges', 'Yangtze', 'Mekong'] },
        { id: 'railway', name: 'Railway Words', words: ['bogie', 'coupling', 'sleeper', 'ballast', 'gauge', 'points', 'siding', 'junction', 'viaduct', 'tender'], clash: ['station'] },
        { id: 'detectives', name: 'Fictional Detectives', words: ['Poirot', 'Marple', 'Holmes', 'Morse', 'Maigret', 'Columbo', 'Rebus', 'Wimsey', 'Dupin', 'Father Brown'] },
        { id: 'phonetic', name: 'Phonetic Alphabet', words: ['Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo', 'Foxtrot', 'Golf', 'Hotel', 'Juliet', 'Kilo'] },
        { id: 'timezones', name: 'Time Words', words: ['dawn', 'dusk', 'twilight', 'midnight', 'noon', 'daybreak', 'nightfall', 'sunrise', 'sundown', 'small hours'] },
      ],
    },
    {
      id: 'theatre',
      name: 'The Old Theatre',
      cats: [
        { id: 'theatre', name: 'In the Theatre', words: ['stage', 'curtain', 'wings', 'aisle', 'balcony', 'box office', 'usher', 'spotlight', 'programme', 'trapdoor'] },
        { id: 'dances', name: 'Dances', words: ['waltz', 'tango', 'salsa', 'tap', 'jive', 'rumba', 'polka', 'samba', 'quickstep', 'cha-cha'] },
        { id: 'costume', name: 'Costume Box', words: ['wig', 'cape', 'mask', 'feather boa', 'top hat', 'cloak', 'monocle', 'corset', 'ruff', 'crown'] },
        { id: 'makeup', name: 'Stage Make-up', words: ['rouge', 'powder', 'lipstick', 'mascara', 'greasepaint', 'blusher', 'eyeliner', 'glitter', 'false lashes', 'fake blood'] },
        { id: 'applause', name: 'Audience Reactions', words: ['applause', 'encore', 'bravo', 'ovation', 'curtain call', 'boo', 'cheer', 'gasp', 'heckle', 'laughter'] },
        { id: 'showtypes', name: 'Kinds of Show', words: ['comedy', 'tragedy', 'farce', 'pantomime', 'revue', 'cabaret', 'melodrama', 'mime', 'musical', 'puppet show'] },
        { id: 'crew', name: 'Backstage Crew', words: ['director', 'stagehand', 'prompter', 'dresser', 'stage manager', 'lighting', 'sound', 'props', 'flyman', 'understudy'] },
        { id: 'interval', name: 'At the Interval', words: ['ice cream', 'wine', 'queue', 'bar', 'bell', 'loo', 'chat', 'stretch', 'peanuts', 'lemonade'] },
        { id: 'operas', name: 'Operas', words: ['Carmen', 'Tosca', 'Aida', 'Norma', 'La Boheme', 'Fidelio', 'Turandot', 'Rigoletto', 'Nabucco', 'Lohengrin'] },
        { id: 'ballets', name: 'Ballets', words: ['Giselle', 'Swan Lake', 'Coppelia', 'Nutcracker', 'Firebird', 'Sylphide', 'Raymonda', 'Don Quixote', 'Petrushka', 'Bayadere'] },
        { id: 'balletterms', name: 'Ballet Steps', words: ['plie', 'pirouette', 'arabesque', 'jete', 'pointe', 'barre', 'chasse', 'releve', 'entrechat', 'fouette'], clash: ['dances'] },
        { id: 'playwrights', name: 'Playwrights', words: ['Ibsen', 'Chekhov', 'Wilde', 'Shaw', 'Beckett', 'Pinter', 'Moliere', 'Brecht', 'Marlowe', 'Stoppard'] },
        { id: 'musicals', name: 'Musicals', words: ['Cats', 'Annie', 'Grease', 'Evita', 'Hair', 'Wicked', 'Rent', 'Hamilton', 'Oliver', 'Les Mis'] },
        { id: 'commedia', name: 'Stock Characters', words: ['Harlequin', 'Columbine', 'Pierrot', 'Pantalone', 'Punch', 'Judy', 'Scaramouche', 'Pulcinella', 'Dame', 'Villain'] },
      ],
    },
    {
      id: 'museum',
      name: 'The Grand Museum',
      cats: [
        { id: 'inmuseum', name: 'In the Museum', words: ['exhibit', 'gallery', 'curator', 'plinth', 'display case', 'audio guide', 'gift shop', 'cloakroom', 'ticket desk', 'guard'] },
        { id: 'dinosaurs', name: 'Dinosaurs', words: ['T. rex', 'Stegosaurus', 'Triceratops', 'Velociraptor', 'Diplodocus', 'Brachiosaurus', 'Iguanodon', 'Allosaurus', 'Ankylosaurus', 'Spinosaurus'] },
        { id: 'egypt', name: 'Ancient Egypt', words: ['pharaoh', 'pyramid', 'sphinx', 'mummy', 'papyrus', 'scarab', 'obelisk', 'hieroglyph', 'sarcophagus', 'tomb'] },
        { id: 'artsupplies', name: 'Art Supplies', words: ['easel', 'palette', 'canvas', 'brush', 'charcoal', 'pastel', 'sketchbook', 'crayon', 'ink', 'watercolor'] },
        { id: 'sculptmat', name: "Sculptor's Materials", words: ['marble', 'bronze', 'clay', 'granite', 'plaster', 'wax', 'alabaster', 'limestone', 'terracotta', 'soapstone'], clash: ['fossils'] },
        { id: 'fossils', name: 'Fossils & Rocks', words: ['ammonite', 'trilobite', 'amber', 'quartz', 'flint', 'slate', 'basalt', 'obsidian', 'chalk', 'pumice'] },
        { id: 'inventions', name: 'Inventions', words: ['telephone', 'printing press', 'compass', 'light bulb', 'steam engine', 'telescope', 'radio', 'wheel', 'camera', 'typewriter'] },
        { id: 'space', name: 'Space Hall', words: ['rocket', 'astronaut', 'satellite', 'comet', 'galaxy', 'nebula', 'orbit', 'crater', 'meteor', 'space suit'] },
        { id: 'artmovements', name: 'Art Movements', words: ['Cubism', 'Baroque', 'Rococo', 'Impressionism', 'Surrealism', 'Dada', 'Pop Art', 'Fauvism', 'Futurism', 'Bauhaus'] },
        { id: 'sculptors', name: 'Sculptors', words: ['Rodin', 'Michelangelo', 'Bernini', 'Donatello', 'Moore', 'Hepworth', 'Brancusi', 'Giacometti', 'Canova', 'Calder'] },
        { id: 'armour', name: 'Suit of Armor', words: ['helmet', 'visor', 'breastplate', 'gauntlet', 'chain mail', 'shield', 'greave', 'pauldron', 'gorget', 'sabaton'] },
        { id: 'oldinstruments', name: 'Old Instruments', words: ['lute', 'harpsichord', 'lyre', 'sackbut', 'viol', 'recorder', 'harp', 'spinet', 'hurdy-gurdy', 'crumhorn'] },
        { id: 'rome', name: 'Ancient Rome', words: ['toga', 'forum', 'aqueduct', 'gladiator', 'chariot', 'mosaic', 'villa', 'legion', 'amphitheater', 'senate'] },
        { id: 'museumshop', name: 'Gift Shop', words: ['postcard', 'poster', 'bookmark', 'fridge magnet', 'tote bag', 'keyring', 'mug', 'jigsaw', 'pencil', 'snow globe'], clash: ['inmuseum'] },
      ],
    },
    {
      id: 'winter',
      name: 'Winter Village',
      cats: [
        { id: 'snowday', name: 'Snow Day', words: ['sled', 'snowman', 'snowball', 'mittens', 'scarf', 'earmuffs', 'icicle', 'snowflake', 'slush', 'igloo'], clash: ['wardrobe'] },
        { id: 'winterbakes', name: 'Winter Bakes', words: ['gingerbread', 'stollen', 'mince pie', 'panettone', 'yule log', 'shortbread', 'fruitcake', 'cinnamon bun', 'macaroon', 'sugar cookie'] },
        { id: 'decorations', name: 'Decorations', words: ['tinsel', 'bauble', 'garland', 'wreath', 'fairy lights', 'star', 'angel', 'bell', 'holly', 'mistletoe'] },
        { id: 'wrapping', name: 'Wrapping Gifts', words: ['paper', 'tape', 'bow', 'gift tag', 'box', 'scissors', 'tissue paper', 'string', 'sticker', 'ribbon'] },
        { id: 'arctic', name: 'Arctic Animals', words: ['polar bear', 'walrus', 'narwhal', 'arctic fox', 'reindeer', 'musk ox', 'beluga', 'ermine', 'lemming', 'snow hare'] },
        { id: 'wardrobe', name: 'Winter Wardrobe', words: ['parka', 'beanie', 'thermals', 'boots', 'fleece', 'gloves', 'cardigan', 'duffle coat', 'snood', 'balaclava'] },
        { id: 'feast', name: 'Winter Feast', words: ['turkey', 'stuffing', 'gravy', 'cranberry sauce', 'roast potatoes', 'sprouts', 'ham', 'chestnuts', 'pigs in blankets', 'trifle'] },
        { id: 'partygames', name: 'Party Games', words: ['charades', 'musical chairs', 'pass the parcel', 'bingo', 'twenty questions', 'hide and seek', 'sardines', 'treasure hunt', 'Simon says', 'consequences'] },
        { id: 'cosy', name: 'Cozy Things', words: ['blanket', 'slippers', 'cocoa', 'hot water bottle', 'quilt', 'cushion', 'candle', 'armchair', 'woolly socks', 'rug'] },
        { id: 'festivals', name: 'Winter Festivals', words: ['Hanukkah', 'Diwali', 'Kwanzaa', 'Yule', 'Hogmanay', 'Solstice', 'Christmas', 'St Lucia', 'Epiphany', 'Lunar New Year'] },
        { id: 'winterbirds', name: 'Winter Birds', words: ['waxwing', 'bullfinch', 'goldfinch', 'chickadee', 'redwing', 'fieldfare', 'siskin', 'brambling', 'cardinal', 'junco'] },
        { id: 'nordic', name: 'Nordic Words', words: ['hygge', 'fika', 'sauna', 'fjord', 'lagom', 'smorgasbord', 'ombudsman', 'saga', 'troll', 'sisu'] },
      ],
    },
  ];

  const api = { CHAPTERS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.WordDecks = api;
})(typeof window !== 'undefined' ? window : globalThis);

// ---- fairness and decoys -----------------------------------------------------------------------
// FAIR[catId] = {
//   avoid: { otherCatId: [words] }  words of catId that could honestly belong to otherCat: dropped when
//                                   otherCat is in the same level (a slip there would feel unfair)
//   lures: { otherCatId: [[word, why]] }  decoys: words of catId that LOOK like otherCat but clearly
//                                   aren't once you think. From DECOYS_FROM, a level that has both
//                                   categories includes them. `why` is shown on the win screen.
//   hard: true                      a knowledge-heavy topic: none before HARD_FROM, then more per level
//                                   as the game goes on (hardFor in generate.js)
// }
(function (root) {
  const FAIR = {
    // seaside
    seacreatures: { lures: { postcard: [['seal', 'a seal is an animal here, not a wax seal']] } },
    icecream: { avoid: { snacks: ['chocolate', 'caramel'] } },
    boats: { clash: ['harbor'], lures: { fair: [['gondola', 'a Venice boat, not a ride car']] } },
    blues: { avoid: { seabirds: ['teal'] }, lures: { boats: [['navy', 'a shade of blue, not a ship'], ['sapphire', 'a blue, not a yacht name']], weather: [['sky', 'sky blue, not the weather']] } },
    snacks: { clash: ['fair'] },
    shells: { hard: true, lures: { fish: [['clam', 'a shell, not a fish'], ['oyster', 'a shell, not a fish']] } },
    harbor: { avoid: { seabirds: ['crane'] }, clash: ['boats'] },
    fair: { lures: { seabirds: [['hook a duck', 'a fairground game, not a bird']] } },
    // kitchen
    baking: { avoid: { breakfast: ['eggs', 'milk', 'butter'], spices: ['vanilla'] }, lures: { desserts: [['icing', 'an ingredient, not a dessert']] } },
    breakfast: { lures: { baking: [['muffin', 'a breakfast, not a cupboard ingredient']] } },
    pans: { lures: { utensils: [['steamer', 'a pan, not a hand tool']] } },
    spices: { avoid: { teas: ['ginger'], veg: ['pepper'] } },
    teas: { avoid: { herbs: ['peppermint', 'chamomile'] }, lures: { veg: [['green', 'green tea, not a vegetable']] } },
    // library
    genres: { lures: { languages: [['romance', 'a book genre here, not a language family']] } },
    shakespeare: { hard: true, lures: { chess: [['King Lear', 'a play, not a chess piece']], greekgods: [['Pericles', 'a play (and a statesman), not a god']] } },
    planets: { avoid: { greekgods: ['Uranus'] }, lures: { greekgods: [['Jupiter', 'Roman, not Greek: a planet'], ['Mars', 'Roman, not Greek: a planet'], ['Neptune', 'Roman, not Greek: a planet'], ['Venus', 'Roman, not Greek: a planet'], ['Mercury', 'Roman, not Greek: a planet'], ['Saturn', 'Roman, not Greek: a planet']] } },
    greekgods: { hard: true, lures: { planets: [['Apollo', 'a god (and a moon mission), not a planet']] } },
    library: { avoid: { greekgods: ['atlas'] } },
    languages: { lures: { greekgods: [['Greek', 'a language, not a god']] } },
    painters: { hard: true },
    philosophers: { hard: true, lures: { greekgods: [['Plato', 'a philosopher, not a god'], ['Socrates', 'a philosopher, not a god'], ['Aristotle', 'a philosopher, not a god']] } },
    muses: { hard: true },
    dickens: { hard: true },
    latin: { hard: true },
    french: { hard: true, lures: { desserts: [['coulis', 'a cooking term (a fruit sauce), not a dessert']] } },
    japanese: { hard: true, avoid: { desserts: ['mochi'] } },
    cocktails: { hard: true, lures: { fruit: [['bellini', 'a cocktail, not a fruit']] } },
    measures: { hard: true },
    mushrooms: { hard: true },
    border: { hard: true },
    apples: { hard: true },
    raptors: { hard: true },
    wildflowers: { hard: true },
    // lodge
    fireside: { avoid: { cardgames: ['poker'] } },
    knots: { hard: true, avoid: { snowsports: ['figure eight'] } },
    cardgames: { hard: true, avoid: { fireside: ['poker'] }, lures: { gamesnight: [['patience', 'a card game (solitaire), not a board game'], ['snap', 'a card game']] } },
    knitting: { lures: { snowsports: [['cable', 'a knitting stitch, not a ski lift']] } },
    stars: { hard: true, lures: { forest: [['Taurus', 'a constellation (the bull), not a forest animal']] } },
    gems: { hard: true },
    ranges: { hard: true },
    alpine: { hard: true },
    hotdrinks: { avoid: { fireside: [] } },
    // train
    station: { avoid: { railway: ['signal'] } },
    sleeper: { avoid: { railway: ['ladder'] } },
    countries: { avoid: { rivers: [] }, lures: { capitals: [['Chile', 'a country: its capital is Santiago'], ['Norway', 'a country: its capital is Oslo']] } },
    capitals: { hard: true },
    rivers: { hard: true, lures: { countries: [['Amazon', 'a river, not a country']] } },
    railway: { hard: true, lures: { sleeper: [['sleeper', 'a beam under the rails here, not a bed']] } },
    detectives: { hard: true, lures: { phonetic: [['Morse', 'a TV detective, not a code word']] } },
    phonetic: { hard: true, lures: { window: [['Hotel', 'a code word (H), not a view']], pastimes: [['Golf', 'a code word (G), not a pastime']] } },
    timezones: { avoid: { phonetic: [] } },
    // theatre
    costume: { avoid: { makeup: ['mask'] } },
    showtypes: { avoid: { operas: [], musicals: ['musical'] } },
    crew: { lures: { costume: [['dresser', 'a backstage job, not a costume']] } },
    interval: { lures: { theatre: [['bar', 'where you go at the interval']] } },
    operas: { hard: true, lures: { dances: [['Carmen', 'an opera, not a dance']] } },
    ballets: { hard: true, clash: ['balletterms'] },
    balletterms: { hard: true, lures: { dances: [['pirouette', 'a ballet step, not a ballroom dance']] } },
    playwrights: { hard: true, lures: { costume: [['Wilde', 'a playwright, not a costume']] } },
    musicals: { hard: true, lures: { costume: [['Hair', 'a musical, not a wig']], showtypes: [['Cats', 'a musical (a show), not a kind of show']] } },
    commedia: { hard: true, lures: { crew: [['Dame', 'a pantomime character, not a crew job']] } },
    // market
    streetfood: { avoid: { fabrics: ['crepe'] } },
    reds: { hard: true, lures: { jewellery: [['ruby', 'a shade of red here, not something you wear']] } },
    fabrics: { hard: true },
    currencies: { hard: true },
    oldtrades: { hard: true, lures: { shopkeepers: [['chandler', 'an old trade (candles), not a shop today']] } },
    coins: { hard: true },
    cheesemkt: { hard: true },
    shoes: { lures: { hats: [['wedge', 'a shoe, not a hat']] } },
    coffee: { lures: { exotic: [['affogato', 'coffee poured on ice cream, not a fruit']] } },
    cereals: { hard: true },
    composers: { hard: true },
    // garden
    greens: { avoid: { trees: ['olive'], veggarden: ['pea'] }, lures: { trees: [['forest', 'forest green, not a tree']], berries: [['lime', 'a green, not a berry']] } },
    pond: { avoid: { farm: ['duck'] } },
    farm: { avoid: { pond: ['goose'] } },
    seasons: { lures: { pond: [['spring', 'a season here, not a water spring']] } },
    shed: { lures: { bugs: [['cobweb', 'found in the shed, not a creature']] } },
    // museum
    egypt: { lures: { fossils: [['scarab', 'an Egyptian beetle charm, not a fossil']] } },
    artsupplies: { avoid: { sculptmat: ['charcoal'] }, lures: { inmuseum: [['easel', 'an art supply, not museum furniture']] } },
    sculptmat: { avoid: { fossils: ['granite', 'limestone', 'marble'] } },
    fossils: { hard: true, avoid: { sculptmat: ['slate', 'flint'] }, lures: { sculptmat: [['amber', 'fossil tree resin, not a carving stone']] } },
    inventions: { lures: { space: [['telescope', 'an invention for looking at space, not something in it']] } },
    space: { avoid: { inventions: ['rocket'] } },
    artmovements: { hard: true, lures: { sculptors: [['Bauhaus', 'an art school and movement, not a sculptor']] } },
    sculptors: { hard: true },
    armour: { hard: true, avoid: { inmuseum: ['guard'] } },
    oldinstruments: { hard: true },
    rome: { hard: true, lures: { egypt: [['mosaic', 'Roman tile art, not Egyptian']] } },
    museumshop: { lures: { inmuseum: [['postcard', 'something to buy, not an exhibit']] } },
    // winter
    snowday: { avoid: { wardrobe: ['mittens', 'scarf', 'earmuffs'] } },
    wardrobe: { avoid: { snowday: ['gloves', 'boots'] } },
    winterbakes: { lures: { cosy: [['yule log', 'a chocolate cake, not wood for the fire']] } },
    decorations: { avoid: { wrapping: ['bell'] } },
    wrapping: { avoid: { decorations: ['ribbon', 'bow'] } },
    feast: { avoid: { winterbakes: ['trifle'] } },
    partygames: { lures: { feast: [['sardines', 'a hiding game, not a fish dish']] } },
    arctic: { lures: { wardrobe: [['ermine', 'a stoat in its winter coat, not a fur trim']] } },
    festivals: { hard: true },
    winterbirds: { hard: true, lures: { festivals: [['cardinal', 'a red songbird here']] } },
    nordic: { hard: true, lures: { cosy: [['hygge', 'a Danish word for coziness, not a thing']] } },
  };
  const DECOYS_FROM = 15;
  const HARD_FROM = 15;
  const decks = root.WordDecks || (typeof module !== 'undefined' && module.exports);
  for (const ch of decks.CHAPTERS) for (const c of ch.cats) {
    const f = FAIR[c.id];
    if (!f) continue;
    if (f.clash) c.clash = [...new Set([...(c.clash || []), ...f.clash])];
    if (f.avoid) c.avoid = f.avoid;
    if (f.lures) c.lures = f.lures;
    if (f.hard) c.hard = true;
    for (const [other, list] of Object.entries(f.lures || {})) for (const [w] of list) if (!c.words.includes(w)) c.words.push(w);
  }
  // clashes go both ways
  for (const ch of decks.CHAPTERS) for (const c of ch.cats) for (const o of c.clash || []) {
    const other = ch.cats.find((x) => x.id === o);
    if (other && !(other.clash || []).includes(c.id)) other.clash = [...(other.clash || []), c.id];
  }
  Object.assign(decks, { FAIR, DECOYS_FROM, HARD_FROM });
})(typeof window !== 'undefined' ? window : module.exports);
