/** GES NaCCA Kindergarten (KG 1-2) learning-area lesson seeds. */

import type { LessonBank } from "@/lib/curriculum-lesson-types";

export const KG_LESSONS: LessonBank = [
  /* -- English: Language & Literacy --------------------------------------- */
  {
    slug: "english-oral-language",
    subject: "ENGLISH",
    title: "Talk, Sing & Listen",
    emoji: "🗣️",
    strand: "Oral Language & Phonemic Awareness",
    summary: "Listen to sounds, say words clearly and join in songs and rhymes.",
    objectives: ["Hear and repeat the sounds at the start of words.", "Speak in full sentences about familiar things."],
    notes: [
      {
        heading: "Sounds all around us",
        body: "We use our ears to listen and our mouths to make sounds. Every word is made of small sounds called phonemes.",
        points: ["The word 'ball' starts with the /b/ sound.", "Clap once for each part (syllable) in a word: ba-na-na has 3 claps."],
      },
      {
        heading: "Rhymes and songs",
        body: "Rhyming words sound the same at the end. Songs help us remember new words and speak with confidence.",
        points: ["cat, hat, mat rhyme.", "Sing a short song about your name and clap the beat."],
      },
    ],
    keyTerms: [["Sound", "A noise we hear, like /m/ in 'mama'."], ["Rhyme", "Words that sound the same at the end."], ["Sentence", "A group of words that tells a complete idea."]],
    activity: {
      title: "Sound hunt in the classroom",
      materials: "No special materials needed.",
      steps: ["Sit in a circle with your teacher.", "Say your name aloud and tap the syllables.", "Find one object starting with /b/ or /m/ and tell the class."],
    },
    quiz: [
      ["Which word starts with the /b/ sound?", "Ball", "Sun", "Mango", "Fish", "'Ball' begins with /b/."],
      ["Which word rhymes with 'cat'?", "Hat", "Dog", "Cup", "Pen", "'Hat' and 'cat' both end with -at."],
      ["How many claps (syllables) are in 'ba-na-na'?", "3", "1", "2", "4", "Say it slowly: ba - na - na."],
      ["What do we use to hear sounds?", "Ears", "Feet", "Hands", "Eyes", "Our ears help us listen."],
      ["Which is a complete sentence?", "I am Kofi.", "Kofi", "Am", "I", "'I am Kofi.' tells a whole idea."],
    ],
  },
  {
    slug: "english-vocabulary",
    subject: "ENGLISH",
    title: "Words Around Me",
    emoji: "📚",
    strand: "Vocabulary & Shared Reading",
    summary: "Name everyday objects, actions and colours, and enjoy short picture stories.",
    objectives: ["Name at least five objects in the classroom.", "Answer simple questions about a short story."],
    notes: [
      {
        heading: "Naming words",
        body: "A naming word (noun) tells us the name of a person, place, animal or thing.",
        points: ["People: mama, teacher, friend.", "Things: book, cup, chair, spoon.", "Places: home, school, market."],
      },
      {
        heading: "Reading a picture story",
        body: "Look at each picture before reading the words. Ask: Who is in the picture? What is happening?",
        points: ["Point to the words as your teacher reads.", "Retell the story in your own words."],
      },
    ],
    keyTerms: [["Noun", "A word that names a person, place, animal or thing."], ["Colour", "How something looks, like red or blue."], ["Story", "A telling of events that happen."]],
    activity: {
      title: "My classroom word box",
      materials: "Paper scraps and a box.",
      steps: ["Walk around the room with a partner.", "Name three things and say their colour.", "Draw one of the words on a scrap of paper."],
    },
    quiz: [
      ["Which word names a thing?", "Book", "Run", "Happy", "Jump", "'Book' is a thing you can hold."],
      ["What colour is a ripe mango usually?", "Yellow", "Blue", "Black", "Purple", "Ripe mangoes are often yellow-orange."],
      ["Where do we borrow books?", "Library", "Kitchen", "Bathroom", "Farm", "A library keeps books for reading."],
      ["Which animal says 'moo'?", "Cow", "Cat", "Bird", "Goat", "A cow makes a 'moo' sound."],
      ["Which word is an action?", "Run", "Table", "Spoon", "Hat", "'Run' tells us what someone does."],
    ],
  },
  {
    slug: "english-writing",
    subject: "ENGLISH",
    title: "My First Letters",
    emoji: "✍️",
    strand: "Pre-Writing & Letter Formation",
    summary: "Trace big letters, hold a pencil safely and begin writing your own name.",
    objectives: ["Hold a pencil correctly and trace simple strokes.", "Recognise the letters in your own name."],
    notes: [
      {
        heading: "Get ready to write",
        body: "Sit with both feet on the floor. Hold your pencil with your thumb and first finger, resting on your middle finger.",
        points: ["Start traces from the top.", "Use big arm movements in the air before writing on paper."],
      },
      {
        heading: "Letters in my name",
        body: "Names begin with a capital letter. Say each letter of your name aloud as you trace it.",
        points: ["Capital letters are tall and straight.", "Write neatly on the line, from left to right."],
      },
    ],
    keyTerms: [["Capital letter", "A big letter used to start a name."], ["Trace", "Follow over a dotted line."], ["Stroke", "One line you draw with a pencil."]],
    activity: {
      title: "Air-writing and sand tracing",
      materials: "A tray of sand or flour, or a large sheet of paper.",
      steps: ["Write the first letter of your name in the air.", "Trace the same letter in the sand with one finger.", "Try writing your name on paper."],
    },
    quiz: [
      ["Which letter starts the word 'Ama'?", "A", "B", "C", "M", "'Ama' begins with the capital letter A."],
      ["Which way do we write across a page?", "Left to right", "Right to left", "Bottom to top", "In circles", "We read and write from left to right in English."],
      ["Which is a capital letter?", "K", "k", "a", "b", "'K' is the big (capital) form."],
      ["What should we use to write on paper?", "Pencil", "Spoon", "Cup", "Shoe", "A pencil makes marks we can read."],
      ["Where do we start a letter when tracing?", "At the top", "At the bottom", "In the middle", "Anywhere", "Starting at the top helps letters face the right way."],
    ],
  },

  /* -- Mathematics: Numeracy ---------------------------------------------- */
  {
    slug: "maths-numbers",
    subject: "MATHS",
    title: "Counting 1 to 10",
    emoji: "🔢",
    strand: "Number Sense & Numeration",
    summary: "Count objects carefully, match numbers and compare more and less.",
    objectives: ["Count up to 10 objects accurately.", "Say which group has more or fewer."],
    notes: [
      {
        heading: "Count one by one",
        body: "Touch each object once as you say the counting numbers in order: 1, 2, 3, 4, 5, 6, 7, 8, 9, 10.",
        points: ["The last number you say tells how many there are.", "Point to each item so you do not count one twice."],
      },
      {
        heading: "More, fewer, same",
        body: "Compare two groups by lining them up side by side.",
        points: ["The longer line has more.", "If both lines end together, they are the same (equal)."],
      },
    ],
    keyTerms: [["Count", "Say numbers in order to find how many."], ["More", "A greater number of things."], ["Equal", "The same number of things."]],
    activity: {
      title: "Count bottle tops",
      materials: "10 clean bottle tops or stones.",
      steps: ["Place 4 tops in one row and 6 in another.", "Count each row aloud.", "Say which row has more and make both rows equal."],
    },
    quiz: [
      ["What number comes after 5?", "6", "4", "7", "3", "We count 5, then 6."],
      ["Which number is the smallest?", "1", "9", "5", "3", "1 is the first counting number."],
      ["Count: 🍎 🍎 🍎 🍎. How many apples?", "4", "3", "5", "2", "Touch each apple: 1, 2, 3, 4."],
      ["Which group has more?", "7 stones", "3 stones", "2 stones", "5 stones", "7 is greater than 5, 3 and 2."],
      ["What number shows no objects at all?", "0", "1", "2", "10", "Zero means none."],
    ],
  },
  {
    slug: "maths-operations",
    subject: "MATHS",
    title: "Add & Take Away",
    emoji: "➕",
    strand: "Operations (Addition & Subtraction)",
    summary: "Put groups together to add and take some away to subtract within 10.",
    objectives: ["Add two small groups and find the total.", "Take away objects and find what remains."],
    notes: [
      {
        heading: "Putting together (+)",
        body: "Addition means joining groups. The plus sign (+) tells us to put together.",
        points: ["2 mangoes + 3 mangoes = 5 mangoes.", "Count all the objects after joining them."],
      },
      {
        heading: "Taking away (-)",
        body: "Subtraction means removing some from a group. The minus sign (-) tells us to take away.",
        points: ["5 cups - 2 cups = 3 cups.", "Count how many are left."],
      },
    ],
    keyTerms: [["Add", "Put groups together."], ["Take away", "Remove some from a group."], ["Total", "How many altogether."]],
    activity: {
      title: "Snack maths",
      materials: "Small fruits or beans.",
      steps: ["Put 3 beans and 2 beans together; count the total.", "Take 2 beans away; count what is left.", "Tell your partner the two number stories."],
    },
    quiz: [
      ["2 + 2 = ?", "4", "3", "5", "1", "Two and two make four."],
      ["5 - 1 = ?", "4", "6", "3", "5", "Take one away from 5 to get 4."],
      ["Ama has 3 sweets and gets 2 more. How many now?", "5", "4", "6", "1", "3 + 2 = 5."],
      ["There are 4 chairs; 2 are taken out. How many remain?", "2", "6", "3", "1", "4 - 2 = 2."],
      ["What is 0 + 6?", "6", "0", "7", "5", "Adding zero leaves the number unchanged."],
    ],
  },
  {
    slug: "maths-shapes-measure",
    subject: "MATHS",
    title: "Shapes & Patterns",
    emoji: "📐",
    strand: "Geometry, Patterns & Measurement",
    summary: "Recognise flat shapes, make repeating patterns and compare lengths.",
    objectives: ["Name circle, square and triangle.", "Continue a simple repeating pattern."],
    notes: [
      {
        heading: "Flat shapes",
        body: "Shapes have edges (sides) and corners.",
        points: ["Circle: round, no straight sides, no corners.", "Square: 4 equal straight sides, 4 corners.", "Triangle: 3 straight sides, 3 corners."],
      },
      {
        heading: "Patterns and lengths",
        body: "A pattern repeats in the same order. We can compare length using hand spans or a ruler.",
        points: ["Red, blue, red, blue...", "A longer ribbon reaches further than a short one."],
      },
    ],
    keyTerms: [["Side", "A straight or curved edge of a shape."], ["Corner", "Where two sides meet."], ["Pattern", "Something that repeats in order."]],
    activity: {
      title: "Shape walk",
      materials: "Paper cut-outs of circle, square, triangle.",
      steps: ["Hold up each cut-out and trace its edges with a finger.", "Find one object in class shaped like each one.", "Make a pattern using two shapes."],
    },
    quiz: [
      ["Which shape has 3 sides?", "Triangle", "Circle", "Square", "Rectangle", "Tri- means three sides."],
      ["Which shape has no corners?", "Circle", "Square", "Triangle", "Rectangle", "A circle is all curved."],
      ["What comes next: 🔴 🔵 🔴 🔵 🔴 ?", "🔵", "🔴", "🟡", "🟢", "The colours alternate red and blue."],
      ["Which shape has 4 equal sides?", "Square", "Triangle", "Circle", "Oval", "All four sides of a square are equal."],
      ["What can we use to measure a pencil's length?", "Ruler", "Spoon", "Plate", "Cup", "A ruler shows centimetres."],
    ],
  },

  /* -- Science / Environmental Studies ------------------------------------ */
  {
    slug: "science-living-things",
    subject: "SCIENCE",
    title: "Plants & Animals",
    emoji: "🌱",
    strand: "Living Things in Our Environment",
    summary: "Explore plants, animals and what they need to grow and stay healthy.",
    objectives: ["Name parts of a plant and common animals.", "State what living things need."],
    notes: [
      {
        heading: "Parts of a plant",
        body: "Most plants have roots, a stem, leaves and flowers or fruits.",
        points: ["Roots drink water from the soil.", "Leaves use sunlight to make food.", "Fruits hold seeds that grow into new plants."],
      },
      {
        heading: "Animals around us",
        body: "Animals need food, water, air and a safe place to live. Some live on farms, some in water and some in trees.",
        points: ["A cow gives us milk.", "A hen lays eggs.", "Bees help flowers make fruits."],
      },
    ],
    keyTerms: [["Root", "The part of a plant in the soil."], ["Seed", "What grows into a new plant."], ["Habitat", "The home of an animal or plant."]],
    activity: {
      title: "Bean seed observer",
      materials: "A bean seed, damp cotton wool and a small cup.",
      steps: ["Place the bean on damp cotton in the cup.", "Look at it each morning for five days.", "Draw what sprouts and tell your teacher."],
    },
    quiz: [
      ["Which part of a plant takes in water from the soil?", "Root", "Leaf", "Flower", "Fruit", "Roots absorb water and minerals."],
      ["What do plants need to grow?", "Water and sunlight", "Only stones", "Only plastic", "Nothing", "Plants need water, air, sunlight and soil."],
      ["Which animal gives us eggs?", "Hen", "Goat", "Cow", "Dog", "Hens lay eggs."],
      ["Where do fish live?", "In water", "In the sky", "On a roof", "Inside a book", "Fish breathe with gills in water."],
      ["Which of these is a living thing?", "Mango tree", "Chair", "Stone", "Spoon", "A tree grows and needs food and water."],
    ],
  },
  {
    slug: "science-matter-energy",
    subject: "SCIENCE",
    title: "My Senses & Materials",
    emoji: "👀",
    strand: "Senses, Everyday Materials & Weather",
    summary: "Use your five senses safely and sort materials by how they feel and look.",
    objectives: ["Match each sense to the body part used.", "Describe everyday materials using simple words."],
    notes: [
      {
        heading: "Our five senses",
        body: "We learn about the world through sight (eyes), hearing (ears), smell (nose), taste (tongue) and touch (skin).",
        points: ["Never taste unknown things.", "Smell flowers gently rather than sniffing chemicals."],
      },
      {
        heading: "Materials and weather",
        body: "Objects are made from materials such as wood, metal, plastic, cloth and glass. Ghana has sunny, rainy and windy weather.",
        points: ["Metal spoons feel cold and hard.", "Cloth is soft.", "We use umbrellas and raincoats in the rainy season."],
      },
    ],
    keyTerms: [["Sense", "A way our body learns about the world."], ["Material", "What an object is made from."], ["Weather", "How the air feels outside each day."]],
    activity: {
      title: "Feel-and-guess bag",
      materials: "A cloth bag with a spoon, sponge, stone and wooden block.",
      steps: ["Feel one item without looking.", "Describe it: hard or soft, smooth or rough.", "Guess the material and check together."],
    },
    quiz: [
      ["Which body part helps us see?", "Eyes", "Ears", "Nose", "Skin", "Our eyes give us sight."],
      ["Which material is usually soft?", "Cloth", "Iron", "Glass", "Stone", "Cloth can be folded and feels soft."],
      ["What do we use when it rains?", "Umbrella", "Sunglasses", "Fan", "Blanket", "An umbrella keeps off the rain."],
      ["Which sense tells us a lemon is sour?", "Taste", "Hearing", "Sight", "Touch", "Our tongue senses sour taste."],
      ["Which of these is safe to taste?", "A known ripe banana", "An unknown powder", "Soap", "Paint", "Only eat food that a trusted adult gives you."],
    ],
  },
  {
    slug: "science-earth-environment",
    subject: "SCIENCE",
    title: "My Family & Environment",
    emoji: "🏡",
    strand: "Environment, Health & Safety",
    summary: "Care for our home, school and surroundings, and practise healthy habits.",
    objectives: ["Name ways to keep the environment clean.", "Practise simple hygiene and safety habits."],
    notes: [
      {
        heading: "Our shared environment",
        body: "Our home, school and community belong to all of us. Clean air, clean water and clean surroundings keep us healthy.",
        points: ["Put rubbish in the bin.", "Water plants instead of wasting water.", "Keep the compound free of broken bottles."],
      },
      {
        heading: "Healthy habits",
        body: "Wash hands with soap before eating and after using the toilet. Brush your teeth twice a day.",
        points: ["Cover your nose and mouth when you cough.", "Drink clean, safe water."],
      },
    ],
    keyTerms: [["Environment", "Everything around us: land, air, water and living things."], ["Hygiene", "Habits that keep us clean and healthy."], ["Rubbish", "Waste we must dispose of safely."]],
    activity: {
      title: "Clean corner challenge",
      materials: "Broom, dustpan and a bin.",
      steps: ["With your teacher, look for litter near the classroom.", "Pick up safe paper pieces and place them in the bin.", "Wash your hands with soap afterwards."],
    },
    quiz: [
      ["Where should we put used wrappers?", "In a bin", "On the floor", "In the gutter", "Under a desk", "Bins keep our surroundings clean."],
      ["When should we wash our hands with soap?", "Before eating", "Only at night", "Never", "Only after playing", "Wash before eating and after the toilet."],
      ["How should we save water?", "Turn off the tap after use", "Leave the tap running", "Throw water away", "Waste water", "Closing the tap saves water."],
      ["Which keeps our teeth healthy?", "Brushing twice daily", "Eating sweets all day", "Not drinking water", "Never brushing", "Brushing removes germs and food bits."],
      ["A broken bottle on the ground is...", "Dangerous", "A toy", "Safe to kick", "Food", "Broken glass can cut you; tell an adult."],
    ],
  },

  {
    slug: "science-agric-tech",
    subject: "SCIENCE",
    title: "Farm & Tools",
    emoji: "🛠️",
    strand: "Introductory Agriculture & Technology",
    summary: "Discover farm animals, crops, simple tools and how we use technology safely.",
    objectives: ["Name two crops or farm animals in Ghana.", "Use simple farm and classroom tools safely."],
    notes: [
      {
        heading: "Farming around us",
        body: "Farmers grow crops like cassava, maize, yam and vegetables, and keep animals such as goats, sheep, cows and poultry.",
        points: ["Crops give us food; animals give us milk, eggs, meat and skins.", "Weeds compete with crops for water and sunlight."],
      },
      {
        heading: "Simple tools",
        body: "A hoe, cutlass, watering can and wheelbarrow help farmers work. Simple machines and everyday technology make tasks easier.",
        points: ["Carry tools pointed downwards.", "Ask an adult before using sharp or heavy tools."],
      },
    ],
    keyTerms: [["Crop", "A plant grown for food or other use."], ["Tool", "Something that helps us do work."], ["Poultry", "Farm birds such as chickens and ducks."]],
    activity: {
      title: "Plant a vegetable seed",
      materials: "A small cup, soil, water and a seed (okra or bean).",
      steps: ["Fill the cup with soft soil and push the seed in slightly.", "Water gently and place in sunlight.", "Draw the plant when its first leaves appear."],
    },
    quiz: [
      ["Which of these is a crop?", "Cassava", "Goat", "Hoe", "Hen", "Cassava is a plant grown for food."],
      ["Which animal gives us eggs?", "Hen", "Cow", "Goat", "Sheep", "Hens lay eggs."],
      ["Which tool carries soil or loads easily?", "Wheelbarrow", "Spoon", "Pencil", "Plate", "A wheelbarrow has a wheel to move heavy loads."],
      ["Why do farmers remove weeds?", "Weeds take water and light from crops", "Weeds make soil sweeter", "Weeds are tools", "Weeds give eggs", "Removing weeds helps crops grow well."],
      ["How should a child handle a sharp farm tool?", "Ask an adult and never play with it", "Run with it", "Point it at friends", "Put it in a pocket", "Sharp tools can cause injuries."],
    ],
  },

  /* -- History: Our Heritage ---------------------------------------------- */
  {
    slug: "history-people-community",
    subject: "HISTORY",
    title: "Me & My Family",
    emoji: "👨‍👩‍👧",
    strand: "Personal & Family History",
    summary: "Talk about your family, your name and the stories elders tell.",
    objectives: ["Describe your family and where you live.", "Retell a short family story."],
    notes: [
      {
        heading: "My story begins with my family",
        body: "Every person has a name, a family and a home. Families help us learn language, kindness and traditions.",
        points: ["Ask an elder how you got your name.", "Listen to stories about your grandparents."],
      },
      {
        heading: "Remembering and sharing",
        body: "Stories passed from one generation to the next help us remember where we come from.",
        points: ["Tell a story in the order it happened: first, next, last."],
      },
    ],
    keyTerms: [["Family", "People who care for and live with us."], ["Elder", "An older person with much experience."], ["Tradition", "Something a family or community does for many years."]],
    activity: {
      title: "My family tree drawing",
      materials: "A sheet of paper and crayons.",
      steps: ["Draw yourself at the bottom.", "Add the people who care for you above.", "Tell the class one kind thing someone in your family does."],
    },
    quiz: [
      ["Who can tell us stories about when our parents were children?", "A grandparent or elder", "A stranger", "A stone", "A book with no words", "Elders remember family history."],
      ["Which word tells the order of a story?", "First, next, last", "Blue, red, green", "Big, small", "Hot, cold", "These words show what happened in order."],
      ["What is a tradition?", "Something done for many years", "A type of food only", "A new game", "A colour", "Traditions are passed down through generations."],
      ["Who is part of your family?", "The people who care for you", "Only your teacher", "Everyone in Ghana", "Only neighbours", "Family members care for one another."],
      ["How do we show respect to elders?", "Listen politely", "Interrupt them", "Ignore them", "Laugh at them", "Listening politely shows respect."],
    ],
  },
  {
    slug: "history-ghana",
    subject: "HISTORY",
    title: "Our Ghanaian Celebrations",
    emoji: "🎉",
    strand: "National Symbols & Celebrations",
    summary: "Meet Ghana's flag, national anthem and joyful festivals.",
    objectives: ["Recognise Ghana's flag colours.", "Name one Ghanaian celebration."],
    notes: [
      {
        heading: "The flag of Ghana",
        body: "Ghana's flag has red, yellow and green stripes with a black star in the middle. Red remembers those who fought for freedom, yellow stands for wealth and sunshine, green for forests and farms, and the black star is Ghana's symbol.",
        points: ["Ghana became independent on 6 March 1957."],
      },
      {
        heading: "Celebrations together",
        body: "Ghanaians celebrate Independence Day, festivals and community gatherings with music, dancing and family meals.",
        points: ["Homowo is celebrated by the Ga people.", "Afahye is celebrated in the Central Region."],
      },
    ],
    keyTerms: [["Flag", "A symbol of a country."], ["Independence", "Being free to rule our own country."], ["Festival", "A joyful community celebration."]],
    activity: {
      title: "Colour the Ghana flag",
      materials: "Paper and red, yellow, green and black crayons.",
      steps: ["Colour three horizontal stripes: red, yellow, green.", "Draw a black five-pointed star in the centre.", "Sing the first line of the national anthem together."],
    },
    quiz: [
      ["How many stripes does the Ghana flag have?", "3", "2", "4", "5", "Red, yellow and green - three stripes."],
      ["What is in the middle of Ghana's flag?", "A black star", "A lion", "A sun", "A tree", "The black star is Ghana's national symbol."],
      ["In which month is Independence Day?", "March", "January", "July", "December", "Ghana celebrates independence on 6 March."],
      ["Which colour on the flag stands for forests and farms?", "Green", "Red", "Yellow", "Black", "Green represents our rich land and forests."],
      ["What do people do at a festival?", "Sing, dance and gather", "Sleep all day", "Hide at home", "Throw rubbish", "Festivals bring communities together in joy."],
    ],
  },
  {
    slug: "history-heroes-culture",
    subject: "HISTORY",
    title: "Stories & Songs of Our People",
    emoji: "🥁",
    strand: "Oral Traditions & Cultural Heritage",
    summary: "Enjoy folktales, proverbs, drums and dances from Ghana's communities.",
    objectives: ["Retell a simple Ghanaian folktale.", "Name one cultural instrument or dance."],
    notes: [
      {
        heading: "Folktales and proverbs",
        body: "For many years, Ghanaian elders taught lessons through stories and short wise sayings called proverbs.",
        points: ["Many folktales feature clever animals like the tortoise.", "Stories often teach honesty, patience and respect."],
      },
      {
        heading: "Music and dance",
        body: "Drums, rattles and bells keep the rhythm at gatherings. Different communities have their own dances and cloth patterns.",
        points: ["The talking drum can copy the sound of speech.", "Kente cloth comes from the Ashanti and Ewe traditions."],
      },
    ],
    keyTerms: [["Folktale", "A story passed down by word of mouth."], ["Proverb", "A short wise saying."], ["Rhythm", "A repeating pattern of beats."]],
    activity: {
      title: "Clap the story rhythm",
      materials: "Hands or a small container drum.",
      steps: ["Clap a steady beat: clap, clap, pause.", "Take turns telling one part of a tortoise story.", "Add a drumbeat for the clever moment."],
    },
    quiz: [
      ["How were folktales mostly passed down long ago?", "By word of mouth", "By television", "By phone", "By newspapers", "Elders told stories aloud to children."],
      ["Which instrument keeps the beat in many Ghanaian dances?", "Drum", "Violin", "Flute", "Trumpet", "Drums provide rhythm."],
      ["What is a proverb?", "A short wise saying", "A type of shoe", "A long song", "A market day", "Proverbs teach lessons in few words."],
      ["Which clever animal appears in many Ghanaian stories?", "Tortoise", "Camel", "Penguin", "Kangaroo", "The tortoise is a famous clever character."],
      ["Kente cloth is associated with which peoples?", "Ashanti and Ewe", "Only fishermen", "Only farmers", "No one", "Kente is woven by Ashanti and Ewe weavers."],
    ],
  },

  /* -- Social Studies ----------------------------------------------------- */
  {
    slug: "social-my-environment",
    subject: "SOCIAL_STUDIES",
    title: "My School & Neighbourhood",
    emoji: "🏫",
    strand: "Community & Helper Roles",
    summary: "Learn about the people who help our school and neighbourhood every day.",
    objectives: ["Name three community helpers.", "Say how each helper supports us."],
    notes: [
      {
        heading: "People who help us",
        body: "A community is a group of people living or working near one another. Everyone has a role.",
        points: ["Teachers help us learn.", "Nurses and doctors keep us healthy.", "Farmers grow our food.", "Drivers take people and goods to market."],
      },
      {
        heading: "Working together",
        body: "We show appreciation by saying thank you, obeying rules and helping at home and school.",
        points: ["Take turns and share materials.", "Keep community places clean."],
      },
    ],
    keyTerms: [["Community", "People who live or work together in one area."], ["Helper", "Someone whose work benefits others."], ["Role", "The job or part someone plays."]],
    activity: {
      title: "Community helper charades",
      materials: "Picture cards or simply imagination.",
      steps: ["Act out a helper (teacher, farmer, nurse) without speaking.", "Let friends guess the job.", "Say one way that helper helps you."],
    },
    quiz: [
      ["Who helps us learn at school?", "Teacher", "Driver", "Tailor", "Builder", "Teachers guide our learning."],
      ["Who grows the food we eat?", "Farmer", "Doctor", "Carpenter", "Singer", "Farmers plant and harvest crops."],
      ["What is a community?", "People living or working together", "One single house", "A kind of fruit", "A school bell", "A community is a group of people in an area."],
      ["Who looks after sick people?", "Nurse", "Farmer", "Driver", "Baker", "Nurses and doctors care for the sick."],
      ["How can we thank a helper?", "Say 'thank you'", "Shout at them", "Ignore them", "Take their things", "Kind words show appreciation."],
    ],
  },
  {
    slug: "social-ghana-map",
    subject: "SOCIAL_STUDIES",
    title: "Ghana, Our Home",
    emoji: "🗺️",
    strand: "Location & Simple Maps",
    summary: "Find Ghana on a map, name familiar places and learn about directions.",
    objectives: ["Point out Ghana on a simple map.", "Use left, right, up and down to describe places."],
    notes: [
      {
        heading: "Where we live",
        body: "Ghana is a country in West Africa. It is bordered by Burkina Faso to the north, Togo to the east, Cote d'Ivoire to the west and the Atlantic Ocean to the south.",
        points: ["Accra is the capital city.", "The Volta Lake is one of the largest artificial lakes in the world."],
      },
      {
        heading: "Reading a simple map",
        body: "A map is a drawing that shows where places are. Symbols and colours stand for roads, rivers, schools and towns.",
        points: ["North is up, South is down, East is right, West is left."],
      },
    ],
    keyTerms: [["Map", "A drawing of a place seen from above."], ["Capital", "The main city of a country."], ["Direction", "The way something lies, like north or south."]],
    activity: {
      title: "Draw a path to school",
      materials: "Paper and crayons.",
      steps: ["Draw your home on the left and your school on the right.", "Add a road between them.", "Describe the path using left, right and straight ahead."],
    },
    quiz: [
      ["Which continent is Ghana in?", "Africa", "Europe", "Asia", "Australia", "Ghana is in West Africa."],
      ["What is the capital of Ghana?", "Accra", "Kumasi", "Tamale", "Ho", "Accra is Ghana's capital city."],
      ["Which ocean lies south of Ghana?", "Atlantic Ocean", "Indian Ocean", "Arctic Ocean", "Pacific Ocean", "Ghana's southern coast meets the Atlantic."],
      ["On a map, which direction is usually up?", "North", "South", "East", "West", "Maps are usually drawn with North at the top."],
      ["What is a map?", "A drawing showing where places are", "A storybook", "A type of drum", "A fruit", "Maps help us find our way."],
    ],
  },
  {
    slug: "social-citizenship-safety",
    subject: "SOCIAL_STUDIES",
    title: "Keeping Safe & Being Kind",
    emoji: "🤝",
    strand: "Citizenship, Respect & Safety",
    summary: "Practise kindness, obey safety rules and know who to ask for help.",
    objectives: ["Show respect for people and property.", "Follow basic road and playground safety rules."],
    notes: [
      {
        heading: "Being a good citizen",
        body: "A good citizen is kind, honest, obeys rules and cares for public property.",
        points: ["Share and take turns.", "Say 'please' and 'thank you'.", "Do not damage school books or desks."],
      },
      {
        heading: "Stay safe",
        body: "Look both ways before crossing a road. Never go anywhere with a stranger without a trusted adult's permission.",
        points: ["Hold an adult's hand near busy roads.", "Tell a teacher or parent if something worries you."],
      },
    ],
    keyTerms: [["Citizen", "A member of a country or community."], ["Respect", "Treating people and things with care."], ["Safe", "Free from danger."]],
    activity: {
      title: "Safe or unsafe?",
      materials: "None needed.",
      steps: ["Teacher calls out an action: 'crossing without looking', 'holding hands at the zebra crossing'.", "Children show thumbs up for safe or thumbs down for unsafe.", "Explain why."],
    },
    quiz: [
      ["What should you do before crossing a road?", "Look both ways", "Run quickly with eyes closed", "Play on the road", "Ignore cars", "Look left, right and left again."],
      ["Which is kind behaviour?", "Sharing your crayons", "Grabbing a friend's book", "Laughing at someone", "Pushing in line", "Sharing shows kindness."],
      ["Who can you tell if you feel unsafe?", "A trusted adult", "A stranger on the street", "No one", "A barking dog", "Parents and teachers are there to help."],
      ["How do we care for school property?", "Use books gently", "Write on desks", "Tear pages", "Throw chalk", "Gentle use keeps things for everyone."],
      ["Polite words include...", "'Please' and 'thank you'", "'Go away'", "'Mine only'", "'Hurry up'", "Polite words make others feel respected."],
    ],
  },

  /* -- Computing: ICT ----------------------------------------------------- */
  {
    slug: "computing-tools",
    subject: "COMPUTING",
    title: "Meet the Computer",
    emoji: "💻",
    strand: "Introduction to ICT Tools",
    summary: "Name the parts of a computer and what each part does.",
    objectives: ["Identify the monitor, keyboard and mouse.", "State one safe way to use a computer."],
    notes: [
      {
        heading: "Parts of a computer",
        body: "A computer has parts we can see (hardware) and instructions it follows (software).",
        points: ["Monitor: shows pictures and words (the screen).", "Keyboard: type letters and numbers.", "Mouse or touchpad: point and choose.", "Printer: puts words and pictures on paper."],
      },
      {
        heading: "Using computers responsibly",
        body: "Computers help us learn, draw and communicate. Sit with straight backs, take breaks and ask an adult before pressing unknown buttons.",
      },
    ],
    keyTerms: [["Hardware", "The parts of a computer you can touch."], ["Screen", "The part that displays information."], ["Keyboard", "The keys you press to type."]],
    activity: {
      title: "Label the computer",
      materials: "A classroom computer or a drawn picture of one.",
      steps: ["Point to the screen, keyboard and mouse.", "Say what each part does.", "Practise typing the first letter of your name."],
    },
    quiz: [
      ["Which part shows words and pictures?", "Monitor", "Keyboard", "Mouse", "Printer", "The monitor is the screen."],
      ["Which part do we use to type?", "Keyboard", "Screen", "Speaker", "Printer", "We press keys on the keyboard."],
      ["Which part puts work onto paper?", "Printer", "Mouse", "Monitor", "Keyboard", "A printer prints documents."],
      ["Which is hardware?", "The keyboard", "A song file", "A spelling game", "A picture file", "Hardware is the physical part you can touch."],
      ["How should we sit at a computer?", "With a straight back", "Lying on the floor", "Very close to the screen", "Standing on a chair", "Good posture keeps our body healthy."],
    ],
  },
  {
    slug: "computing-safety",
    subject: "COMPUTING",
    title: "Safe & Kind Online",
    emoji: "🛡️",
    strand: "Digital Safety & Wellbeing",
    summary: "Keep personal details private, ask a grown-up and take screen breaks.",
    objectives: ["Name personal information that should stay private.", "Know what to do if something online feels strange."],
    notes: [
      {
        heading: "Keep private things private",
        body: "Do not share your full name, home address, phone number, school or photos with strangers online.",
        points: ["Ask a parent or teacher before chatting or clicking links.", "Never meet an online friend in person by yourself."],
      },
      {
        heading: "Healthy screen habits",
        body: "Take a short break after using a screen, look away at something far away, and balance screen time with outdoor play.",
        points: ["Be kind in messages - words can hurt.", "Tell an adult if a message makes you uncomfortable."],
      },
    ],
    keyTerms: [["Private", "For you and your trusted family only."], ["Stranger", "Someone you do not know."], ["Screen break", "A short rest away from a device."]],
    activity: {
      title: "Private or share?",
      materials: "Cards with words like 'favourite colour', 'home address', 'phone number'.",
      steps: ["Sort each card into 'safe to share' and 'keep private'.", "Discuss why home address and phone number stay private.", "Practise saying 'I will ask my teacher'."],
    },
    quiz: [
      ["Which should you keep private online?", "Your home address", "Your favourite colour", "Your favourite fruit", "A cartoon character", "An address tells strangers where you live."],
      ["What should you do if an unknown person messages you?", "Tell a trusted adult", "Reply with your phone number", "Share your photo", "Meet them alone", "An adult can help you stay safe."],
      ["How should we speak to others online?", "Kindly and politely", "With insults", "In ALL CAPS always", "By sharing secrets", "Kindness applies online too."],
      ["Why take screen breaks?", "To rest your eyes and body", "To break the computer", "To avoid learning", "To stay still all day", "Breaks protect your eyes and help you focus."],
      ["Can you click any pop-up advert?", "No - ask an adult first", "Yes, always", "Only at night", "Only if it is colourful", "Pop-ups may be unsafe or misleading."],
    ],
  },
  {
    slug: "computing-solving",
    subject: "COMPUTING",
    title: "Follow the Steps",
    emoji: "🧩",
    strand: "Sequencing & Unplugged Problem Solving",
    summary: "Put instructions in the right order - the foundation of coding.",
    objectives: ["Follow a numbered list of steps.", "Spot and fix a step that is out of order."],
    notes: [
      {
        heading: "Algorithms are step-by-step",
        body: "An algorithm is a set of clear steps that solves a problem. Computers follow steps in the exact order we give them.",
        points: ["'Wash hands - dry hands - eat' is a good order.", "If steps are mixed up, the result may be wrong."],
      },
      {
        heading: "Give clear instructions",
        body: "Say exactly what to do and in what order. Give one instruction at a time.",
        points: ["'Turn left' is clearer than 'go that way'.", "Test your steps and improve them."],
      },
    ],
    keyTerms: [["Algorithm", "A list of steps to complete a task."], ["Sequence", "The order in which steps happen."], ["Debug", "Find and fix a mistake in steps."]],
    activity: {
      title: "Guide a blindfolded friend",
      materials: "A scarf for a blindfold (optional).",
      steps: ["Place a safe obstacle in the room.", "Give step-by-step directions to guide your partner around it.", "Compare which instructions were clear."],
    },
    quiz: [
      ["What is an algorithm?", "A list of clear steps", "A computer virus", "A type of screen", "A keyboard key", "Algorithms tell a computer or friend what to do step by step."],
      ["Which order makes sense?", "Wash hands, dry hands, eat", "Eat, wash hands, dry hands", "Dry hands, wash hands, eat", "Eat, dry hands, wash hands", "We wash and dry before eating."],
      ["Why does step order matter?", "Steps must follow the right sequence", "Order never matters", "Computers skip steps", "It makes the screen bigger", "A computer follows steps exactly as written."],
      ["What does 'debug' mean?", "Find and fix a mistake", "Buy a new computer", "Turn off the lights", "Write a song", "Debugging corrects errors in instructions."],
      ["Which instruction is clearest?", "Take 3 steps forward", "Go somewhere", "Move", "Do it", "A clear instruction gives an exact action and amount."],
    ],
  },
];
