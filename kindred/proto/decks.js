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
        { id: 'baking', name: 'Baking', words: ['flour', 'sugar', 'butter', 'eggs', 'yeast', 'baking soda', 'vanilla', 'cocoa', 'milk', 'icing'] },
        { id: 'utensils', name: 'Utensils', words: ['whisk', 'ladle', 'spatula', 'tongs', 'peeler', 'grater', 'sieve', 'rolling pin', 'colander', 'masher'] },
        { id: 'pans', name: 'Pots & Pans', words: ['skillet', 'wok', 'saucepan', 'stockpot', 'casserole', 'roasting pan', 'frying pan', 'griddle', 'dutch oven', 'steamer'] },
        { id: 'veg', name: 'Vegetables', words: ['carrot', 'potato', 'onion', 'leek', 'cabbage', 'pea', 'turnip', 'parsnip', 'broccoli', 'celery'] },
        { id: 'fruit', name: 'Fruit', words: ['apple', 'pear', 'plum', 'cherry', 'peach', 'banana', 'orange', 'lemon', 'apricot', 'grape'] },
        { id: 'breakfast', name: 'Breakfast', words: ['porridge', 'toast', 'pancakes', 'waffles', 'cereal', 'bacon', 'omelet', 'muffin', 'granola', 'crumpet'] },
        { id: 'pasta', name: 'Pasta Shapes', words: ['penne', 'fusilli', 'spaghetti', 'macaroni', 'farfalle', 'lasagna', 'ravioli', 'linguine', 'rigatoni', 'orzo'] },
        { id: 'spices', name: 'Spices', words: ['cinnamon', 'nutmeg', 'paprika', 'cumin', 'ginger', 'clove', 'turmeric', 'pepper', 'saffron', 'cardamom'], clash: ['herbs'] },
        { id: 'cheese', name: 'Cheeses', words: ['cheddar', 'brie', 'feta', 'gouda', 'stilton', 'mozzarella', 'parmesan', 'ricotta', 'camembert', 'edam'] },
        { id: 'soups', name: 'Soups', words: ['tomato', 'minestrone', 'chowder', 'gazpacho', 'broth', 'bisque', 'borscht', 'miso', 'goulash', 'consomme'] },
        { id: 'bread', name: 'Breads', words: ['bagel', 'baguette', 'brioche', 'ciabatta', 'focaccia', 'pita', 'rye', 'sourdough', 'naan', 'bun'], clash: ['breakfast'] },
        { id: 'desserts', name: 'Desserts', words: ['trifle', 'pudding', 'pie', 'tart', 'crumble', 'custard', 'mousse', 'sundae', 'jelly', 'cobbler'] },
        { id: 'teas', name: 'In the Teapot', words: ['earl grey', 'green', 'chamomile', 'jasmine', 'oolong', 'darjeeling', 'rooibos', 'peppermint', 'assam', 'chai'] },
      ],
    },
    {
      id: 'library',
      name: 'The Old Library',
      cats: [
        { id: 'genres', name: 'Book Genres', words: ['mystery', 'romance', 'thriller', 'poetry', 'fantasy', 'horror', 'western', 'biography', 'memoir', 'sci-fi'] },
        { id: 'punct', name: 'Punctuation', words: ['comma', 'period', 'colon', 'semicolon', 'hyphen', 'dash', 'apostrophe', 'ellipsis', 'bracket', 'question mark'] },
        { id: 'shakespeare', name: 'Shakespeare Plays', words: ['Hamlet', 'Macbeth', 'Othello', 'King Lear', 'The Tempest', 'Twelfth Night', 'Coriolanus', 'Cymbeline', 'Pericles', 'Henry V'] },
        { id: 'greekgods', name: 'Greek Gods', words: ['Zeus', 'Hera', 'Athena', 'Apollo', 'Ares', 'Hermes', 'Poseidon', 'Hades', 'Artemis', 'Demeter'], clash: ['planets'] },
        { id: 'planets', name: 'Planets', words: ['Mercury', 'Venus', 'Earth', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune'], clash: ['greekgods'] },
        { id: 'myth', name: 'Mythical Beasts', words: ['dragon', 'unicorn', 'griffin', 'phoenix', 'mermaid', 'centaur', 'troll', 'goblin', 'ogre', 'kraken'] },
        { id: 'writing', name: 'Writing Tools', words: ['pen', 'pencil', 'quill', 'ink', 'crayon', 'chalk', 'marker', 'typewriter', 'eraser', 'notebook'] },
        { id: 'chess', name: 'Chess', words: ['king', 'queen', 'rook', 'bishop', 'knight', 'pawn', 'checkmate', 'castling'] },
        { id: 'painters', name: 'Painters', words: ['Monet', 'Picasso', 'Van Gogh', 'Rembrandt', 'Vermeer', 'Degas', 'Renoir', 'Matisse', 'Cezanne', 'Turner'] },
        { id: 'composers', name: 'Composers', words: ['Bach', 'Mozart', 'Beethoven', 'Chopin', 'Vivaldi', 'Handel', 'Brahms', 'Haydn', 'Schubert', 'Verdi'] },
        { id: 'instruments', name: 'Instruments', words: ['violin', 'cello', 'flute', 'oboe', 'harp', 'trumpet', 'piano', 'clarinet', 'bassoon', 'tuba'] },
        { id: 'library', name: 'In a Library', words: ['shelf', 'catalog', 'librarian', 'reading lamp', 'bookmark', 'atlas', 'archive', 'index', 'due date', 'quiet sign'] },
        { id: 'languages', name: 'Languages', words: ['French', 'German', 'Spanish', 'Italian', 'Greek', 'Latin', 'Dutch', 'Polish', 'Swedish', 'Japanese'] },
        { id: 'tales', name: 'Fairy Tales', words: ['Cinderella', 'Rapunzel', 'Snow White', 'Rumpelstiltskin', 'Thumbelina', 'Goldilocks', 'Pinocchio', 'Little Red', 'Hansel', 'Puss in Boots'], clash: ['myth'] },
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
      ],
    },
  ];

  const api = { CHAPTERS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.WordDecks = api;
})(typeof window !== 'undefined' ? window : globalThis);
