/** GES NaCCA Lower Primary (Basic 1-3) lesson seeds. */

import type { LessonBank } from "@/lib/curriculum-lesson-types";

export const LOWER_PRIMARY_LESSONS: LessonBank = [
  /* -- English ------------------------------------------------------------ */
  {
    slug: "english-oral-language",
    subject: "ENGLISH",
    title: "Phonics & Clear Reading",
    emoji: "🗣️",
    strand: "Oral Language, Phonics & Reading",
    summary: "Blend letter sounds, read short passages aloud and speak clearly.",
    objectives: ["Blend sounds to read simple words.", "Read a short text with expression and correct pauses."],
    notes: [
      {
        heading: "Blend the sounds",
        body: "Letters stand for sounds. Slide the sounds together to read a word: c-a-t - cat, sh-o-p - shop.",
        points: ["Two letters can make one sound: 'sh' in 'ship', 'ch' in 'chair'.", "Long vowel sounds: 'a-e' in 'cake', 'ee' in 'tree'."],
      },
      {
        heading: "Read aloud with feeling",
        body: "Pause briefly at a full stop (.) and raise your voice a little at a question mark (?).",
        points: ["Read so your listener can hear every word.", "If a word is new, sound it out slowly."],
      },
    ],
    keyTerms: [["Phonics", "Matching letters to their sounds."], ["Blend", "Join sounds together to make a word."], ["Digraph", "Two letters making one sound, like 'sh'."]],
    activity: {
      title: "Sound train",
      materials: "Letter cards.",
      steps: ["Build three words with the same ending, e.g. cat, hat, mat.", "Read each word aloud and change the first sound.", "Make a silly sentence with one word."],
    },
    quiz: [
      ["What sound do the letters 'sh' make in 'ship'?", "/sh/", "/s/ then /h/", "/ch/", "/t/", "Two letters work together as one sound."],
      ["Which word has a long 'a' sound?", "Cake", "Cat", "Cap", "Man", "'Cake' has the a-e pattern."],
      ["What should you do at a full stop?", "Pause briefly", "Read faster", "Skip the sentence", "Shout", "A full stop marks the end of a sentence."],
      ["Blend: b + ee = ?", "Bee", "Bay", "Buy", "Bow", "'ee' makes the long /ee/ sound."],
      ["Which word begins with the same sound as 'chair'?", "Chop", "Ship", "Cat", "Sun", "'Chop' and 'chair' begin with /ch/."],
    ],
  },
  {
    slug: "english-vocabulary",
    subject: "ENGLISH",
    title: "Word Friends & Meanings",
    emoji: "📚",
    strand: "Vocabulary & Reading Comprehension",
    summary: "Grow your word bank with opposites, describing words and story details.",
    objectives: ["Use opposites and describing words correctly.", "Find information in a short passage."],
    notes: [
      {
        heading: "Word families and opposites",
        body: "Opposites have contrasting meanings: hot/cold, big/small, near/far. Describing words (adjectives) tell us more about a noun.",
        points: ["'The red basket' - 'red' describes the basket.", "Word families help us spell: play, plays, played, playing."],
      },
      {
        heading: "Reading to find answers",
        body: "Read the question first, then scan the passage for key words. Answer in a full sentence.",
        points: ["Look for who, where, what and when.", "Use the passage, not just guesses."],
      },
    ],
    keyTerms: [["Opposite", "A word with the reverse meaning."], ["Adjective", "A word that describes a noun."], ["Comprehension", "Understanding what you read."]],
    activity: {
      title: "Opposite pairs match",
      materials: "Paper strips with pairs of words.",
      steps: ["Mix up word cards: hot, cold, wide, narrow, heavy, light.", "Match each pair and act out one pair.", "Write one sentence using two describing words."],
    },
    quiz: [
      ["What is the opposite of 'early'?", "Late", "Soon", "Fast", "Near", "Early and late are opposites."],
      ["Which word describes the noun in 'a tall tree'?", "Tall", "Tree", "A", "Is", "'Tall' describes the tree."],
      ["A passage says 'Kofi went to the market with his mother.' Where did Kofi go?", "The market", "The farm", "The river", "School", "The passage says he went to the market."],
      ["Which word is an opposite pair with 'empty'?", "Full", "Clean", "Round", "Soft", "Empty means nothing inside; full means filled."],
      ["What does 'enormous' mean?", "Very big", "Very small", "Very fast", "Very old", "'Enormous' is a describing word for something huge."],
    ],
  },
  {
    slug: "english-writing",
    subject: "ENGLISH",
    title: "Sentences & Short Stories",
    emoji: "✏️",
    strand: "Grammar & Guided Writing",
    summary: "Write neat, complete sentences using capital letters, full stops and joining words.",
    objectives: ["Write three connected sentences about a familiar topic.", "Use capital letters and full stops correctly."],
    notes: [
      {
        heading: "A complete sentence",
        body: "A sentence begins with a capital letter, makes complete sense and ends with a full stop, question mark or exclamation mark.",
        points: ["'The hen lay an egg.' is a sentence.", "'Hen in the coop' is not a complete sentence."],
      },
      {
        heading: "Join your ideas",
        body: "Use 'and', 'but' and 'because' to connect ideas and make writing flow.",
        points: ["'I like mangoes because they are sweet.'", "Write in order: beginning, middle, end."],
      },
    ],
    keyTerms: [["Capital letter", "The big letter at the start of a sentence or name."], ["Full stop", "The dot (.) at the end of a statement."], ["Conjunction", "A joining word like 'and' or 'but'."]],
    activity: {
      title: "Three-sentence picture story",
      materials: "A picture of a market scene.",
      steps: ["Write one sentence for what you see first.", "Write one sentence for what is happening.", "Write one sentence for how the day ends."],
    },
    quiz: [
      ["Which sentence is written correctly?", "Ama went to school.", "ama went to school", "Went to school ama.", "Ama went to school", "It starts with a capital and ends with a full stop."],
      ["Which word joins two ideas?", "Because", "Basket", "Green", "Quickly", "'Because' gives a reason and joins clauses."],
      ["What must every sentence begin with?", "A capital letter", "A full stop", "A comma", "A number", "Sentences start with capital letters."],
      ["Which is a describing word (adjective)?", "Bright", "Run", "Table", "She", "'Bright' describes a noun."],
      ["Which end mark fits 'Where is my book'?", "?", ".", ",", "!", "A question needs a question mark."],
    ],
  },

  /* -- Mathematics -------------------------------------------------------- */
  {
    slug: "maths-numbers",
    subject: "MATHS",
    title: "Numbers to 1 000",
    emoji: "🔢",
    strand: "Number & Numeration",
    summary: "Read, write, order and round whole numbers up to 1 000.",
    objectives: ["Identify place value of hundreds, tens and ones.", "Order and round numbers to the nearest ten."],
    notes: [
      {
        heading: "Hundreds, tens and ones",
        body: "In 346, the 3 is 3 hundreds (300), the 4 is 4 tens (40) and the 6 is 6 ones. Expanded form: 300 + 40 + 6.",
        points: ["0 can hold a place: 405 means 4 hundreds, 0 tens, 5 ones."],
      },
      {
        heading: "Order and round",
        body: "Compare from the hundreds place first. To round to the nearest 10, look at the ones digit: 5 or more rounds up.",
        points: ["247 rounded to the nearest 10 is 250.", "Use <, > and = to compare: 199 < 201."],
      },
    ],
    keyTerms: [["Place value", "The value of a digit because of its position."], ["Expanded form", "Writing a number as a sum of place values."], ["Round", "Replace a number with the nearest ten or hundred."]],
    activity: {
      title: "Human number line",
      materials: "Number cards 100-1 000.",
      steps: ["Give each learner a card and stand in order from smallest to largest.", "Round your number to the nearest 100.", "Compare two neighbours using < or >."],
    },
    quiz: [
      ["What is the place value of 7 in 472?", "70", "7", "700", "47", "7 is in the tens place."],
      ["Write 300 + 50 + 8 as one number.", "358", "385", "3 508", "3508", "3 hundreds, 5 tens, 8 ones."],
      ["Round 264 to the nearest 10.", "260", "270", "200", "264", "The ones digit is 4, so round down."],
      ["Which symbol fits: 399 __ 401?", "<", ">", "=", "+", "399 is less than 401."],
      ["Which number is the greatest?", "890", "809", "980", "908", "Compare hundreds first: 980 has 9 hundreds and 8 tens."],
    ],
  },
  {
    slug: "maths-operations",
    subject: "MATHS",
    title: "Add, Subtract, Multiply, Divide",
    emoji: "➕",
    strand: "Operations & Problem Solving",
    summary: "Solve four-operation number sentences and Ghanaian money word problems.",
    objectives: ["Multiply and divide using times tables up to 10.", "Solve word problems with cedis and pesewas."],
    notes: [
      {
        heading: "Four operations",
        body: "Addition (+), subtraction (-), multiplication (x) and division (/) help us solve everyday problems.",
        points: ["Multiplication is repeated addition: 4 x 6 = 6 + 6 + 6 + 6 = 24.", "Division shares equally: 24 / 4 = 6."],
      },
      {
        heading: "Money problems",
        body: "GHGHS  1 = 100 pesewas. Add or subtract amounts just like ordinary numbers, keeping cedis and pesewas lined up.",
        points: ["GHGHS  2.50 + GHGHS  1.25 = GHGHS  3.75.", "Find change by subtracting the cost from the amount paid."],
      },
    ],
    keyTerms: [["Product", "The answer to multiplication."], ["Quotient", "The answer to division."], ["Change", "Money returned after paying more than the cost."]],
    activity: {
      title: "Classroom market",
      materials: "Play money and price tags.",
      steps: ["Buy two items and add the total cost.", "Pay with a GHGHS  10 note and work out your change.", "Explain your working to a friend."],
    },
    quiz: [
      ["7 x 6 = ?", "42", "36", "48", "13", "Seven groups of six make 42."],
      ["56 / 8 = ?", "7", "6", "8", "48", "8 x 7 = 56."],
      ["GHGHS  3.50 + GHGHS  2.25 = ?", "GHGHS  5.75", "GHGHS  5.50", "GHGHS  6.75", "GHGHS  5.25", "Add cedis and pesewas separately."],
      ["A book costs GHGHS  6. You pay GHGHS  10. Change?", "GHGHS  4", "GHGHS  16", "GHGHS  3", "GHGHS  6", "10 - 6 = 4 cedis."],
      ["3 packets hold 8 pencils each. Total pencils?", "24", "11", "18", "27", "3 x 8 = 24."],
    ],
  },
  {
    slug: "maths-shapes-measure",
    subject: "MATHS",
    title: "Shapes, Time & Data",
    emoji: "📐",
    strand: "Geometry, Measurement & Data Handling",
    summary: "Measure length and mass, tell time and read simple pictographs.",
    objectives: ["Find perimeter of simple shapes.", "Read a pictograph and answer questions."],
    notes: [
      {
        heading: "Perimeter and units",
        body: "Perimeter is the distance all around a shape. Add the length of every side. 100 cm = 1 m; 1 000 g = 1 kg.",
        points: ["Rectangle 5 cm x 3 cm: perimeter = 5 + 3 + 5 + 3 = 16 cm.", "1 hour = 60 minutes; 1 week = 7 days."],
      },
      {
        heading: "Pictographs",
        body: "A pictograph uses pictures to show counts. Check the key to see what one picture stands for.",
        points: ["If 🍎 = 2 mangoes, then 🍎 🍎 = 4 mangoes."],
      },
    ],
    keyTerms: [["Perimeter", "Total distance around a shape."], ["Mass", "How heavy something is."], ["Key", "What each picture stands for in a chart."]],
    activity: {
      title: "Measure your desk",
      materials: "A ruler or tape measure.",
      steps: ["Measure the length and width of your desk in centimetres.", "Calculate its perimeter.", "Record three classmates' heights on a chart."],
    },
    quiz: [
      ["Perimeter of a square with 6 cm sides?", "24 cm", "12 cm", "36 cm", "6 cm", "6 + 6 + 6 + 6 = 24 cm."],
      ["How many centimetres in 2 metres?", "200 cm", "20 cm", "2 000 cm", "100 cm", "1 m = 100 cm, so 2 m = 200 cm."],
      ["How many minutes in half an hour?", "30", "15", "60", "45", "Half of 60 minutes is 30."],
      ["In a pictograph, 🍌 = 3 bananas. What do 🍌 🍌 show?", "6 bananas", "2 bananas", "3 bananas", "9 bananas", "2 x 3 = 6 bananas."],
      ["Which tool measures mass?", "Scale", "Ruler", "Clock", "Thermometer", "A weighing scale measures mass."],
    ],
  },

  /* -- Science / Environmental Studies ------------------------------------ */
  {
    slug: "science-living-things",
    subject: "SCIENCE",
    title: "Plants, Animals & Health",
    emoji: "🌱",
    strand: "Living Things, Nutrition & the Human Body",
    summary: "Investigate plant parts, food groups and how the human body works.",
    objectives: ["Describe the functions of plant parts.", "Name the main food groups and body parts."],
    notes: [
      {
        heading: "How plants live",
        body: "Roots anchor the plant and absorb water; stems carry water up; leaves make food using sunlight (photosynthesis); flowers develop into fruits with seeds.",
        points: ["A seed needs water, air and warmth to germinate."],
      },
      {
        heading: "Food and our bodies",
        body: "Carbohydrates give energy (rice, cassava, yam), proteins help us grow (fish, beans, eggs), and fruits and vegetables give vitamins.",
        points: ["Clean water and exercise keep our bodies strong.", "Brush your teeth and wash hands to prevent illness."],
      },
    ],
    keyTerms: [["Germination", "When a seed begins to grow."], ["Nutrients", "Substances in food that keep us healthy."], ["Photosynthesis", "How leaves make food using sunlight."]],
    activity: {
      title: "Grow a seedling",
      materials: "Bean seed, soil or damp cotton, small cup, water.",
      steps: ["Plant the bean near the edge of the cup.", "Water it lightly each day and keep it in sunlight.", "Record the height on a chart every two days."],
    },
    quiz: [
      ["Which plant part carries water from roots to leaves?", "Stem", "Flower", "Fruit", "Seed", "The stem transports water and nutrients."],
      ["Which food is rich in protein?", "Beans", "Candy", "Soda", "Salt", "Beans, fish, eggs and meat provide protein."],
      ["What do leaves need to make food?", "Sunlight", "Plastic", "Metal", "Sand", "Leaves use light, water and air."],
      ["Which habit prevents germs spreading?", "Washing hands with soap", "Sharing used cups", "Skipping baths", "Eating with dirty hands", "Soap and water remove germs."],
      ["What is a balanced meal?", "A mix of food groups", "Only rice", "Only sweets", "Only water", "Different food groups give different nutrients."],
    ],
  },
  {
    slug: "science-matter-energy",
    subject: "SCIENCE",
    title: "Materials, Forces & Energy",
    emoji: "⚡",
    strand: "Materials, Simple Machines & Energy",
    summary: "Compare materials, try simple machines and explore light, sound and magnets.",
    objectives: ["Group materials by properties such as magnetic and waterproof.", "Name everyday simple machines."],
    notes: [
      {
        heading: "Properties of materials",
        body: "Materials can be hard or soft, transparent or opaque, waterproof or absorbent. Iron and steel are attracted by magnets; wood and plastic are not.",
        points: ["A raincoat is waterproof.", "A sponge is absorbent."],
      },
      {
        heading: "Forces and simple machines",
        body: "A force is a push or a pull. Levers, pulleys, inclined planes and wheels make work easier.",
        points: ["A wheelbarrow is a lever.", "A ramp is an inclined plane."],
      },
    ],
    keyTerms: [["Force", "A push or a pull."], ["Magnet", "An object that pulls iron or steel."], ["Simple machine", "A tool that makes work easier."]],
    activity: {
      title: "Magnet test",
      materials: "A bar magnet and small objects (spoon, coin, pencil, eraser, nail).",
      steps: ["Predict which objects the magnet will pull.", "Test each object one at a time.", "Sort into magnetic and non-magnetic."],
    },
    quiz: [
      ["Which object will a magnet attract?", "Iron nail", "Wooden spoon", "Plastic cup", "Rubber band", "Magnets attract iron and steel."],
      ["A lever helps us...", "Lift heavy loads more easily", "Make water hot", "Grow plants", "Tell time", "A lever uses a pivot to lift loads."],
      ["Which material is waterproof?", "Plastic raincoat", "Paper towel", "Cotton cloth", "Sponge", "Water runs off plastic rather than soaking in."],
      ["A push or a pull is called a...", "Force", "Mass", "Volume", "Season", "Forces change how objects move."],
      ["Which is a source of light at night?", "Lamp", "Stone", "Chair", "Bottle", "A lamp gives off light."],
    ],
  },
  {
    slug: "science-earth-environment",
    subject: "SCIENCE",
    title: "Weather, Water & Our Environment",
    emoji: "🌍",
    strand: "Earth, Weather & Environmental Care",
    summary: "Observe Ghana's seasons, the water cycle and ways to protect land and water.",
    objectives: ["Describe the water cycle simply.", "List ways to care for soil, water and air."],
    notes: [
      {
        heading: "Weather and seasons",
        body: "Ghana has a rainy season and a dry season. Weather changes day to day; climate is the usual weather over many years.",
        points: ["We measure rainfall with a rain gauge.", "The harmattan brings dry, dusty winds from the north."],
      },
      {
        heading: "The water cycle",
        body: "The sun heats water in rivers and seas so it evaporates into the air. It cools into clouds, falls as rain and flows back to rivers and the sea.",
        points: ["Keep drains clear so rainwater does not flood our streets.", "Plant trees to protect soil from erosion."],
      },
    ],
    keyTerms: [["Evaporation", "Water turning into invisible vapour."], ["Condensation", "Vapour cooling into tiny water drops (clouds)."], ["Erosion", "Soil being washed or blown away."]],
    activity: {
      title: "Mini water cycle in a cup",
      materials: "A clear cup with warm water, a plate and ice cubes.",
      steps: ["Cover the cup with the plate and place ice on top.", "Watch tiny droplets form underneath the plate.", "Talk about evaporation and condensation."],
    },
    quiz: [
      ["What turns water into vapour?", "Heat from the sun", "Cold ice", "A magnet", "A stone", "The sun's heat causes evaporation."],
      ["What is the harmattan?", "Dry dusty wind from the north", "A type of yam", "A heavy flood", "A Ghanaian drum", "Harmattan brings dry, dusty air in the dry season."],
      ["How can we reduce soil erosion?", "Plant trees and grass", "Remove all plants", "Burn bushes", "Dig holes everywhere", "Roots hold soil together."],
      ["Clouds form when water vapour...", "Cools and condenses", "Turns into iron", "Disappears forever", "Becomes sand", "Cooling vapour forms tiny droplets."],
      ["Which keeps our drinking water safe?", "Boiling or treating it", "Leaving it in the sun in a dirty bowl", "Mixing it with soil", "Drinking from a gutter", "Clean, treated water prevents sickness."],
    ],
  },

  {
    slug: "science-agric-tech",
    subject: "SCIENCE",
    title: "Farming, Tools & Everyday Technology",
    emoji: "🛠️",
    strand: "Agriculture, Basic Technology & Design",
    summary: "Learn how crops and livestock are raised and how tools and machines help people work.",
    objectives: ["Describe basic steps in vegetable farming.", "Match simple tools to their uses."],
    notes: [
      {
        heading: "Steps in farming",
        body: "Farmers clear and prepare the land, plant seeds or cuttings, water and weed the crops, harvest them and store or sell the produce.",
        points: ["Good spacing gives each plant room, light and water.", "Farm animals need clean water, shelter and regular feeding."],
      },
      {
        heading: "Tools and technology",
        body: "A hoe loosens soil, a rake levels it, a watering can waters plants and a wheelbarrow carries loads. Technology ranges from simple hand tools to tractors and irrigation pumps.",
        points: ["Match the tool to the job and use it safely."],
      },
    ],
    keyTerms: [["Irrigation", "Supplying water to crops artificially."], ["Harvest", "Gathering ripe crops."], ["Livestock", "Farm animals like cattle, goats and sheep."]],
    activity: {
      title: "Tool match game",
      materials: "Drawings or real examples of a hoe, rake, watering can, wheelbarrow.",
      steps: ["Name each tool and its job.", "Match it to a picture of a farming task.", "List one safety rule for using tools."],
    },
    quiz: [
      ["Which tool is used to water small plants?", "Watering can", "Hoe", "Rake", "Sickle", "A watering can directs water to each plant."],
      ["What is harvesting?", "Gathering ripe crops", "Planting seeds", "Removing weeds", "Building a fence", "Harvesting happens when crops are ready."],
      ["Why should seeds be planted with proper spacing?", "So each plant gets enough light and water", "To waste more land", "To hide the soil", "To stop all rain", "Crowded plants compete for resources."],
      ["Which is livestock?", "Goats", "Maize", "Cassava", "Tomatoes", "Livestock are farm animals."],
      ["What is irrigation?", "Supplying water to farmland", "Selling vegetables", "Making tools", "Counting animals", "Irrigation helps crops grow when rainfall is low."],
    ],
  },

  /* -- History ------------------------------------------------------------ */
  {
    slug: "history-people-community",
    subject: "HISTORY",
    title: "My Family Through Time",
    emoji: "👨‍👩‍👧",
    strand: "Personal, Family & Local History",
    summary: "Build a simple timeline of your life and learn about your community's past.",
    objectives: ["Put personal events in chronological order.", "Interview an elder about community history."],
    notes: [
      {
        heading: "Timelines",
        body: "A timeline shows events in the order they happened, from earliest on the left to most recent on the right.",
        points: ["First: born; next: started school; now: Basic 2.", "Use words such as 'before', 'after' and 'long ago'."],
      },
      {
        heading: "Oral history",
        body: "Asking elders about the past gives us information not found in books. Prepare polite questions and write down the answers.",
        points: ["Ask about the old market, the first school or how people travelled long ago."],
      },
    ],
    keyTerms: [["Timeline", "A line showing events in time order."], ["Chronological", "Arranged from earliest to latest."], ["Oral history", "Stories of the past told by people."]],
    activity: {
      title: "My life timeline",
      materials: "A long strip of paper and crayons.",
      steps: ["Draw 4-5 events from your life in order.", "Add dates or ages where you know them.", "Share one memory with a classmate."],
    },
    quiz: [
      ["On a timeline, the earliest event is shown...", "First (on the left)", "Last", "In the middle", "At the top only", "Timelines run from earliest to latest."],
      ["Which tells about the past from an elder's own memory?", "Oral history", "A weather chart", "A maths table", "A food list", "Oral history comes from spoken accounts."],
      ["Which word means 'happening after something else'?", "After", "Before", "Never", "Always", "'After' places an event later in time."],
      ["A good interview question begins politely with...", "'Excuse me, may I ask...?'", "'Tell me now!'", "'You must answer!'", "'Give me money'", "Politeness encourages elders to share."],
      ["What is a timeline used for?", "Showing events in order", "Measuring mass", "Drawing shapes", "Counting coins", "Timelines organise events chronologically."],
    ],
  },
  {
    slug: "history-ghana",
    subject: "HISTORY",
    title: "Ghana's Independence",
    emoji: "🇬🇭",
    strand: "National History & Symbols",
    summary: "Learn about 6 March 1957, the flag, the anthem and the meaning of freedom.",
    objectives: ["State Ghana's independence date.", "Explain the meaning of the black star and national colours."],
    notes: [
      {
        heading: "6 March 1957",
        body: "Ghana became independent from British rule on 6 March 1957, led by Kwame Nkrumah and many other freedom fighters. Ghana was the first country in sub-Saharan Africa to gain independence.",
        points: ["Independence means Ghanaians govern their own country."],
      },
      {
        heading: "National symbols",
        body: "The flag's red recalls the struggle for freedom, yellow stands for mineral wealth and sunshine, green for forests and farms, and the black star for African unity and freedom.",
        points: ["The national anthem is 'God Bless Our Homeland Ghana'.", "The national motto is 'Unity and Faith, Peace and Progress'."],
      },
    ],
    keyTerms: [["Independence", "Self-rule and freedom from colonial control."], ["National symbol", "Something that represents the whole country."], ["Motto", "A short phrase expressing a nation's ideals."]],
    activity: {
      title: "Design an independence badge",
      materials: "Paper, crayons, red, yellow, green and black colours.",
      steps: ["Draw the flag colours and a black star.", "Write '6 March 1957' underneath.", "Explain one symbol to your group."],
    },
    quiz: [
      ["When did Ghana gain independence?", "6 March 1957", "1 January 1960", "6 June 1957", "21 September 1957", "Ghana became independent on 6 March 1957."],
      ["Who led the movement to independence?", "Kwame Nkrumah", "Yaa Asantewaa", "Samory Toure", "J. B. Danquah (alone)", "Kwame Nkrumah led the Convention People's Party and independence movement."],
      ["What does the black star stand for?", "African unity and freedom", "The river Volta", "Cocoa farming", "The capital city", "The black star symbolises African freedom and unity."],
      ["What does the yellow stripe represent?", "Wealth and sunshine", "Forests", "The sea", "Hard work", "Yellow stands for Ghana's mineral wealth and sunshine."],
      ["What is Ghana's national motto?", "Unity and Faith, Peace and Progress", "Work and Play", "One People, One Destiny", "Peace Before All", "This is Ghana's official motto."],
    ],
  },
  {
    slug: "history-heroes-culture",
    subject: "HISTORY",
    title: "Heroes, Heroines & Festivals",
    emoji: "🏛️",
    strand: "Historical Personalities & Cultural Heritage",
    summary: "Meet Ghanaian heroes and heroines and discover major community festivals.",
    objectives: ["Name two Ghanaian heroes or heroines and their contributions.", "Connect a festival to its community."],
    notes: [
      {
        heading: "People who shaped Ghana",
        body: "Heroes and heroines are people whose courage and service helped others. Yaa Asantewaa led the Ashanti against British colonial forces in 1900. Kwame Nkrumah led Ghana to independence, and many local leaders served their communities.",
        points: ["We honour heroes on Ghana's Heroes' Day."],
      },
      {
        heading: "Festivals of Ghana",
        body: "Festivals mark harvests, remembrance and community identity. Homowo (Ga), Afahye (Central Region), Adae (Ashanti) and Agormanya/Asogli Yam Festival (Volta) bring families together.",
        points: ["Festivals feature drumming, dancing, traditional dress and shared meals."],
      },
    ],
    keyTerms: [["Heroine", "A brave woman admired for her service."], ["Festival", "A public celebration with cultural meaning."], ["Heritage", "Traditions and history passed down to us."]],
    activity: {
      title: "Hero spotlight poster",
      materials: "Paper and markers.",
      steps: ["Choose one Ghanaian hero or heroine.", "Draw a portrait and write two facts about their contribution.", "Present your poster in two sentences."],
    },
    quiz: [
      ["Who led the Ashanti in the Yaa Asantewaa War of 1900?", "Yaa Asantewaa", "Ama Nkrumah", "Queen Amina", "Auntie Mary", "Yaa Asantewaa was the Asantehene's mother who led the resistance."],
      ["Which festival is celebrated by the Ga people?", "Homowo", "Adae", "Afahye", "Asogli", "Homowo means 'hooting at hunger' and marks harvest."],
      ["When is Ghana's Heroes' Day celebrated?", "August", "March", "December", "May", "Heroes' Day falls in August."],
      ["The Asogli Yam Festival is important in which region?", "Volta Region", "Northern Region", "Western Region", "Greater Accra", "The Ewe of the Volta Region celebrate Asogli Te Za."],
      ["What is heritage?", "Traditions and history passed down", "A new mobile phone", "Only old buildings", "A school subject", "Heritage connects us to our ancestors' way of life."],
    ],
  },

  /* -- Social Studies ----------------------------------------------------- */
  {
    slug: "social-my-environment",
    subject: "SOCIAL_STUDIES",
    title: "Community Helpers & Resources",
    emoji: "🏫",
    strand: "Community Life & Interdependence",
    summary: "See how people in a community depend on one another and on local resources.",
    objectives: ["Explain how two community helpers depend on each other.", "Identify local natural and human-made resources."],
    notes: [
      {
        heading: "Working together",
        body: "A farmer grows cassava; a driver takes it to market; a trader sells it; a cook prepares food. Each person's work helps the next.",
        points: ["No community can meet every need alone."],
      },
      {
        heading: "Resources around us",
        body: "Natural resources come from nature: land, water, forests, minerals. Human-made resources include roads, schools, clinics and bridges.",
        points: ["We must use resources wisely so future generations can use them too."],
      },
    ],
    keyTerms: [["Interdependence", "Depending on one another."], ["Natural resource", "Something useful from nature."], ["Community", "People living together in one place."]],
    activity: {
      title: "The cassava chain",
      materials: "Four picture cards: farmer, driver, trader, family.",
      steps: ["Put the cards in the order food travels.", "Explain what would happen if one helper stopped working.", "Name another chain in your community."],
    },
    quiz: [
      ["Which is a natural resource?", "River", "School building", "Road", "Bridge", "A river is provided by nature."],
      ["Who brings farm produce to the market?", "Driver", "Doctor", "Tailor", "Nurse", "Drivers transport goods to market."],
      ["What does 'interdependence' mean?", "People depend on one another", "Everyone lives alone", "Only farmers work", "No one needs help", "Community members rely on each other's work."],
      ["Which is a human-made resource?", "Clinic", "Sunlight", "Forest", "Mineral ore", "People build clinics."],
      ["How should we use natural resources?", "Wisely and without waste", "As fast as possible", "Only for ourselves", "By burning forests", "Careful use protects resources for the future."],
    ],
  },
  {
    slug: "social-ghana-map",
    subject: "SOCIAL_STUDIES",
    title: "Regions & Directions of Ghana",
    emoji: "🗺️",
    strand: "Maps, Regions & Location",
    summary: "Locate Ghana's regions and use compass directions on a map.",
    objectives: ["Name several regions of Ghana and their relative location.", "Use north, south, east and west on a map."],
    notes: [
      {
        heading: "Ghana's 16 regions",
        body: "Ghana has 16 administrative regions, including Greater Accra, Volta, Ashanti, Central, Western, Eastern, Northern, Savannah, North East, Upper East, Upper West, Oti, Bono, Bono East, Ahafo and Western North.",
        points: ["Accra is in the Greater Accra Region.", "Ho is the capital of the Volta Region."],
      },
      {
        heading: "Compass directions",
        body: "A compass rose shows N (north), S (south), E (east) and W (west). North is at the top of most maps.",
        points: ["The Volta Region lies in the south-east of Ghana.", "The Upper West Region is in the north-west."],
      },
    ],
    keyTerms: [["Region", "A large administrative area of a country."], ["Compass rose", "A diagram showing north, south, east and west."], ["Border", "The line where two areas meet."]],
    activity: {
      title: "Region direction game",
      materials: "A simple map of Ghana's 16 regions.",
      steps: ["Point to your own region and name its capital.", "Ask: 'Which region lies north of ours?'", "Use N, S, E or W to describe two regions."],
    },
    quiz: [
      ["How many administrative regions does Ghana have?", "16", "10", "12", "20", "Ghana has 16 regions."],
      ["What is the capital of the Volta Region?", "Ho", "Accra", "Kumasi", "Tamale", "Ho is the regional capital of Volta."],
      ["Which direction is east on a standard map?", "Right", "Left", "Up", "Down", "North is up, east is right."],
      ["Which region surrounds the capital Accra?", "Greater Accra", "Ashanti", "Oti", "Bono", "Accra is in the Greater Accra Region."],
      ["Lake Volta is located mainly in which part of Ghana?", "South-east / Volta area", "Far north", "Western desert", "Only in Accra", "Lake Volta lies in the Volta and Oti areas."],
    ],
  },
  {
    slug: "social-citizenship-safety",
    subject: "SOCIAL_STUDIES",
    title: "Rights, Respect & Road Safety",
    emoji: "🤝",
    strand: "Citizenship, Values & Safety",
    summary: "Understand rights and responsibilities, and stay safe on the road and online.",
    objectives: ["Match basic rights with responsibilities.", "Follow road safety rules."],
    notes: [
      {
        heading: "Rights and responsibilities",
        body: "Every child has the right to education, safety, food and healthcare. With rights come responsibilities: respect others, attend school and care for shared property.",
        points: ["Treat classmates fairly regardless of gender, ability or background."],
      },
      {
        heading: "Road and online safety",
        body: "Use zebra crossings, wear a helmet when riding a bicycle and never play near traffic. Online, never share private details or meet strangers alone.",
        points: ["Report bullying or unsafe messages to an adult."],
      },
    ],
    keyTerms: [["Right", "Something every person should have."], ["Responsibility", "A duty we owe to others."], ["Zebra crossing", "Striped safe place to cross a road."]],
    activity: {
      title: "Rights and responsibilities sort",
      materials: "Cards naming rights and duties.",
      steps: ["Sort cards into 'My right' and 'My responsibility'.", "Pair each right with a matching duty.", "Role-play crossing a road safely."],
    },
    quiz: [
      ["Which is a child's right?", "To go to school", "To break school desks", "To shout at teachers", "To take others' toys", "Education is a child's right."],
      ["Which is a responsibility?", "Respecting classmates", "Taking someone's lunch", "Refusing to help", "Littering", "Respect is a duty we owe others."],
      ["Where is the safest place to cross a busy road?", "At a zebra crossing", "Between parked cars", "Around a bend", "While running", "Zebra crossings give pedestrians priority."],
      ["What should you do if a classmate is being bullied?", "Tell a trusted adult", "Join in", "Laugh", "Hide it", "Adults can stop bullying and keep everyone safe."],
      ["Which is private information?", "Your home address", "Your favourite game", "Your favourite colour", "Your favourite food", "Never share your address with strangers."],
    ],
  },

  /* -- Computing ---------------------------------------------------------- */
  {
    slug: "computing-tools",
    subject: "COMPUTING",
    title: "Hardware, Software & Uses",
    emoji: "💻",
    strand: "ICT Tools & Their Uses",
    summary: "Tell hardware from software and use keyboards and mice safely.",
    objectives: ["Classify common parts as hardware or software.", "Use a keyboard and pointer accurately."],
    notes: [
      {
        heading: "Hardware vs software",
        body: "Hardware is the physical parts of a computer: monitor, keyboard, CPU, printer, mouse. Software is the programs and instructions: a word processor, drawing app or browser.",
        points: ["You can touch hardware; you see software working on the screen."],
      },
      {
        heading: "Care of equipment",
        body: "Keep food and drinks away from computers, carry devices with clean hands and shut them down properly.",
        points: ["Use short, supervised sessions and take eye breaks."],
      },
    ],
    keyTerms: [["Hardware", "Physical parts of a computer."], ["Software", "Programs and instructions a computer runs."], ["CPU", "The 'brain' that processes instructions."]],
    activity: {
      title: "Sort the cards",
      materials: "Cards labelled monitor, keyboard, printer, game app, browser, mouse.",
      steps: ["Sort into Hardware and Software columns.", "Give one use for each item.", "Check equipment care rules in your computer room."],
    },
    quiz: [
      ["Which of these is software?", "A drawing app", "Monitor", "Keyboard", "Printer", "A drawing app is a program (software)."],
      ["Which part is the 'brain' of the computer?", "CPU", "Mouse", "Speaker", "Desk", "The CPU processes instructions."],
      ["Where should drinks be kept when using a computer?", "Away from the device", "On the keyboard", "On the screen", "Inside the CPU", "Spills can damage hardware."],
      ["Which device points and clicks on screen?", "Mouse", "Printer", "CPU", "Scanner", "A mouse controls the pointer."],
      ["What does a browser help us do?", "Visit websites", "Wash dishes", "Measure length", "Print money", "A browser displays web pages."],
    ],
  },
  {
    slug: "computing-safety",
    subject: "COMPUTING",
    title: "Digital Citizenship & Privacy",
    emoji: "🛡️",
    strand: "Online Safety & Responsible Use",
    summary: "Protect passwords, respect others online and think before clicking.",
    objectives: ["Identify private information and safe online habits.", "Respond safely to suspicious messages or links."],
    notes: [
      {
        heading: "Protect yourself",
        body: "Never share passwords, full names, addresses or phone numbers online. Use a strong passphrase and ask a trusted adult before creating an account.",
        points: ["Do not click unexpected links or pop-ups.", "Log out of shared devices when finished."],
      },
      {
        heading: "Be kind and responsible",
        body: "Messages travel fast and can be saved. Think before posting: is it true, kind and safe? Never forward rumours.",
        points: ["Tell an adult if something online upsets or confuses you."],
      },
    ],
    keyTerms: [["Password", "A secret phrase that protects an account."], ["Privacy", "Keeping personal information to yourself."], ["Phishing", "A fake message trying to trick you into sharing details."]],
    activity: {
      title: "Think before you click",
      materials: "Three example messages (one safe, one suspicious, one unkind).",
      steps: ["Decide what to do with each message.", "Explain which details make a message suspicious.", "Write a kind reply to the unkind message."],
    },
    quiz: [
      ["Who may know your password?", "Only you and your trusted guardian", "Everyone in class", "Any website", "Strangers online", "Passwords must stay private."],
      ["What should you do with an unexpected link promising a free prize?", "Ask a trusted adult before clicking", "Click immediately", "Share it with friends", "Enter your phone number", "Such links can be fake or harmful."],
      ["Which information is safe to share on a public profile?", "A favourite book", "Your home address", "Your phone number", "Your date of birth", "Avoid sharing identifying details."],
      ["What is phishing?", "A trick to steal private information", "A type of fish", "A computer screen", "A spelling game", "Phishing messages pretend to be trustworthy."],
      ["Before posting a comment, ask...", "Is it true, kind and safe?", "Is it loud?", "Is it long?", "Is it funny only?", "Think before you share."],
    ],
  },
  {
    slug: "computing-solving",
    subject: "COMPUTING",
    title: "Algorithms & Debugging",
    emoji: "🧩",
    strand: "Computational Thinking & Simple Programming",
    summary: "Write precise step-by-step instructions and fix mistakes in a sequence.",
    objectives: ["Write an algorithm for an everyday task.", "Debug a sequence with one wrong step."],
    notes: [
      {
        heading: "Write precise steps",
        body: "An algorithm must be clear, ordered and complete. A computer will do exactly what you write, not what you meant.",
        points: ["'Press Enter' is precise; 'finish it' is not."],
      },
      {
        heading: "Debug and repeat",
        body: "Testing your steps and fixing errors is called debugging. Repeating a set of steps is called a loop.",
        points: ["Instead of writing 'clap' 5 times, say 'repeat 5 times: clap'."],
      },
    ],
    keyTerms: [["Algorithm", "Ordered steps to solve a problem."], ["Debug", "Find and correct an error."], ["Loop", "Repeat instructions a number of times."]],
    activity: {
      title: "Algorithm for making a sandwich",
      materials: "Bread, spread and a plastic knife (or paper cut-outs).",
      steps: ["Write 5 numbered steps for making a sandwich.", "Swap with a partner and follow their steps exactly.", "Find and fix any missing or mixed-up step."],
    },
    quiz: [
      ["A computer follows instructions...", "Exactly in the order given", "In any order it likes", "Only the last step", "Only when tired", "Sequence matters in computing."],
      ["What is a loop?", "Repeating steps", "A broken key", "A type of screen", "Deleting a file", "Loops repeat instructions without rewriting them."],
      ["Which instruction is precise?", "Repeat 4 times: tap the table", "Tap a bit", "Do it again", "Make it nice", "It states the action and the count."],
      ["What do you do when an algorithm gives the wrong result?", "Debug the steps", "Turn off the power", "Blame the monitor", "Start a new subject", "Debugging means finding and fixing the mistake."],
      ["Which comes first in making tea?", "Boil water", "Drink tea", "Wash the cup afterwards", "Serve a friend", "Steps must follow a sensible order."],
    ],
  },
];
