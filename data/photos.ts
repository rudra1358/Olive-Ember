// Demo photography from Unsplash (free licence). Every photo was checked by eye so the
// dish names match the pictures. The /admin image picker offers this library too.

const u = (id: string) =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=1600&q=80`;

export const photos = {
  // Rooms & people
  diningRoomDark: u("1517248135467-4c7edcad34c4"),
  plateOnTable: u("1414235077428-338989a2e8c0"),
  diningRoomBright: u("1555396273-367ea4eb4db5"),
  barCounter: u("1514933651103-005eec06c04b"),
  diningRoomLamps: u("1590846406792-0adc7f938f1d"),
  terrace: u("1559339352-11d035aa65de"),
  sharedTable: u("1424847651672-bf20a4b0982b"),
  sharingPlates: u("1466978913421-dad2ebd01d17"),
  guestDining: u("1533777857889-4be7c70b33f7"),
  // Kitchen
  chefPass: u("1577219491135-ce391730fb2c"),
  chefFire: u("1600565193348-f74bd3c7ccdf"),
  choppingHerbs: u("1551218808-94e220e084d2"),
  kitchenLine: u("1428515613728-6b4607e44363"),
  spread: u("1504674900247-0877df9cc836"),
  // Small plates
  samosa: u("1601050690597-df0568f70950"),
  skewers: u("1476224203421-9ac39bcb3327"),
  avocadoToast: u("1482049016688-2d3e1b311543"),
  gardenSalad: u("1540189549336-e6e99c3679fe"),
  harvestBowl: u("1546069901-ba9599a7e63c"),
  // Pizza
  margherita: u("1574071318508-1cdbab80d002"),
  fourCheese: u("1513104890138-7c749659a591"),
  diavola: u("1565299624946-b28f40a0ae38"),
  // Pasta
  ragu: u("1551183053-bf91a1d81141"),
  arrabbiata: u("1621996346565-e3dbc646d9a9"),
  farfalle: u("1473093295043-cdd812d0e601"),
  prawnSpaghetti: u("1563379926898-05f4575a45d8"),
  cacioPepe: u("1600803907087-f56d462fd26b"),
  risotto: u("1559847844-5315695dadae"),
  // From the fire
  tikka: u("1599487488170-d11ec9c172f0"),
  steakFrites: u("1600891964092-4316c288032e"),
  ribs: u("1544025162-d76694265947"),
  grilledChicken: u("1432139555190-58524dae6a55"),
  burger: u("1568901346375-23c9450c58cd"),
  paneerMasala: u("1565557623262-b51c2513a641"),
  thali: u("1546833999-b9f581a1996d"),
  curries: u("1585937421612-70a008356fbe"),
  slicedGrill: u("1558030006-450675393462"),
  // Desserts
  tiramisu: u("1571877227200-a0d98ea607e9"),
  pannaCotta: u("1488477181946-6428a0291777"),
  frenchToast: u("1484723091739-30a097e8f929"),
  sundae: u("1563805042-7684c019e1cb"),
  pancakes: u("1567620905732-2d1ec7ab7445"),
  // Drinks
  flatWhite: u("1509042239860-f550ce710b93"),
  latteCups: u("1495474472287-4d71bcdd2085"),
  coldBrew: u("1461023058943-07fcbe16d735"),
  pourOver: u("1497935586351-b67a49e012bf"),
  orangeTonic: u("1514362545857-3bc16c4c7d1b"),
  mojito: u("1551538827-9c037cb4f32a"),
  icedTea: u("1556679343-c7306c1976bc"),
} as const;

export type PhotoKey = keyof typeof photos;

export const photoLibrary: { key: PhotoKey; url: string }[] = (
  Object.keys(photos) as PhotoKey[]
).map((key) => ({ key, url: photos[key] }));
