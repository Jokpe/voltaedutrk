/**
 * Ghana administrative reference (regions and districts). Names only ? no
 * GhanaPostGPS initials/codes are stored in the display names.
 * Source reference: GhanaPostGPS region and district code guide.
 */
export type GhanaRegion = { name: string; districts: string[] };

export const GHANA_REGIONS: GhanaRegion[] = [
  { name: "Ahafo Region", districts: [
    "Asunafo North","Asunafo South","Asutifi North","Asutifi South","Tano South","Tano North",
  ]},
  { name: "Ashanti Region", districts: [
    "Adansi North","Adansi South","Bosome Freho","Adansi Asokwa","Offinso North","Offinso South",
    "Ahafo Ano South East","Asante Akim South","Akrofuom","Afigya Kwabre North","Amansie South",
    "Asokwa","Atwima Nwabiagya North","Bekwai","Asante Akim Central","Kwabre East","Ejisu",
    "Afigya Kwabre","Atwima Kwanwoma","Atwima Nwabiagya","Atwima Mponua","Ejura-Sekyedumase",
    "Kumasi","Kwadaso","Juaben","Mampong","Asante Akim North","Obuasi","Obuasi East","Oforikrom",
    "Old Tafo","Sekyere Afram Plains","Sekyere Central","Sekyere East","Asokore Mampong","Suame",
    "Bosomtwe","Sekyere Kumawu","Amansie Central","Amansie West","Ahafo Ano North","Ahafo Ano South West",
    "Sekyere South",
  ]},
  { name: "Bono Region", districts: [
    "Banda","Berekum East","Berekum West","Dormaa Central","Dormaa East","Dormaa West","Jaman South",
    "Jaman North","Sunyani","Wenchi","Sunyani West","Tain",
  ]},
  { name: "Bono East Region", districts: [
    "Atebubu-Amantin","Sene East","Kintampo North","Kintampo South","Nkoranza North","Nkoranza South",
    "Pru East","Sene West","Techiman","Pru West","Techiman North",
  ]},
  { name: "Central Region", districts: [
    "Abura Asebu Kwamankese","Asikuma / Odoben / Brakwa","Cape Coast","Effutu","Ekumfi","Gomoa East",
    "Hemang Lower Denkyira","Gomoa West","Ajumako Enyan Esiam","Komenda Edina Eguafo","Gomoa Central",
    "Mfantseman","Assin Central","Agona West","Agona East","Assin North","Assin South","Twifo Ati-Morkwa",
    "Upper Denkyira East","Upper Denkyira West","Awutu Senya West","Awutu Senya East",
  ]},
  { name: "Eastern Region", districts: [
    "Akuapem North","Akuapem South","Abuakwa North","Abuakwa South","Fanteakwa South","New Juaben North",
    "Asene Manso Akroso","Atiwa East","Asuogyaman","Birim Central","Achiase","Denkyembour","Fanteakwa North",
    "Nsawam Adoagyiri","Kwahu East","Kwahu South","Kwahu West","Kwaebibirem","Lower Manya Krobo","Akyemansa",
    "New Juaben South","Ayensuano","Kwahu Afram Plains North","Kwahu Afram Plains South","Okere","Suhum",
    "Atiwa West","Upper Manya Krobo","Upper West Akim","West Akim","Birim North","Yilo Krobo","Birim South",
  ]},
  { name: "Greater Accra Region", districts: [
    "Ayawaso Central","Ayawaso North","Ayawaso West","Krowor","Ablekuma Central","Accra","Ashaiman",
    "Ga Central","Adentan","Ga East","Ablekuma North","Ga North","Okaikwei North","Weija Gbawe",
    "Kpone Katamanso","La Dade Kotopon","La Nkwantanang Madina","Ningo Prampram","Shai-Osudoku","Tema West",
    "Korle Klottey","Ga South","Tema","Ablekuma West","Ayawaso East","Ga West","Ada West","Ada East","Ledzokuku",
  ]},
  { name: "North East Region", districts: [
    "Chereponi","East Mamprusi","Mamprugu Moaduri","Bunkpurugu Nakpanduri","West Mamprusi","Yunyoo Nasuan",
  ]},
  { name: "Northern Region", districts: [
    "Kpandai","Tatale Sangule","Gushiegu","Mion","Kumbungu","Tolon","Nanumba North","Nanumba South",
    "Karaga","Sagnerigu","Tamale","Nanton","Savelugu","Saboba","Yendi","Zabzugu",
  ]},
  { name: "Oti Region", districts: [
    "Biakoye","Krachi East","Guan","Jasikan","Kadjebi","Nkwanta North","Krachi Nchumuru","Nkwanta South","Krachi West",
  ]},
  { name: "Savannah Region", districts: [
    "Bole","East Gonja","Central Gonja","North East Gonja","North Gonja","Sawla Tuna Kalba","West Gonja",
  ]},
  { name: "Upper East Region", districts: [
    "Bawku","Bolgatanga","Bolgatanga East","Garu","Kassena Nankana East","Kassena Nankana West","Tempane",
    "Nabdam","Bongo","Pusiga","Builsa North","Builsa South","Talensi","Binduri","Bawku West",
  ]},
  { name: "Upper West Region", districts: [
    "Daffiama Bussie Issa","Jirapa","Lambussie Karni","Lawra","Nandom","Nadowli Kaleo","Sissala East","Sissala West",
    "Wa","Wa East","Wa West",
  ]},
  { name: "Volta Region", districts: [
    "Adaklu","Hohoe","North Dayi","South Dayi","Afadjato South","Agotime Ziope","Ho","Ho West","Keta",
    "Anloga","Kpando","North Tongu","South Tongu","Central Tongu","Akatsi North","Akatsi South","Ketu North","Ketu South",
  ]},
  { name: "Western Region", districts: [
    "Ellembelle","Ahanta West","Jomoro","Effia Kwesimintim","Mpohor","Nzema East","Prestea Huni Valley","Shama",
    "Sekondi-Takoradi","Tarkwa Nsuaem","Wassa Amenfi Central","Wassa Amenfi East","Wassa Amenfi West","Wassa East",
  ]},
  { name: "Western North Region", districts: [
    "Aowin","Bibiani Anhwiaso Bekwai","Bodi","Bia East","Juaboso","Sefwi Akontombra","Sefwi Wiawso","Suaman","Bia West",
  ]},
];
