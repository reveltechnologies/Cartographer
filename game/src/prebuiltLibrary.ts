import type {
  EconomyResourceBundle,
  RegionCreationCategory,
  StructureSizeCategory,
} from "./apiTypes";
import type { MapScale } from "./inkStyle";
import type { RoadStyleKind } from "./roadNetwork";

export type PrebuiltAssetGroup =
  | "icon"
  | "building"
  | "npc"
  | "nature"
  | "road"
  | "landmark"
  | "sea";

export interface PrebuiltAssetSpec {
  id: string;
  name: string;
  group: PrebuiltAssetGroup;
  subcategory: string;
  /** Relative path from `public/` (e.g. `assets/library/buildings/bakery.svg`). */
  publicRelativePath: string;
  /** Runtime fetch URL (e.g. `./assets/library/buildings/bakery.svg`). */
  assetPath: string;
  subject: string;
  scale?: MapScale;
  tier?: number;
  category?: RegionCreationCategory;
  sizeCategory?: StructureSizeCategory;
  recommendedScale?: number;
  isMainBuilding?: boolean;
  isRuler?: boolean;
  concealsInside?: boolean;
  supportsRest?: boolean;
  canWork?: boolean;
  grantsWorkYield?: boolean;
  cost?: EconomyResourceBundle;
  housingSlots?: number;
  housingCost?: number;
  foodUpkeep?: number;
  visitYield?: EconomyResourceBundle;
  workRoles?: string[];
  npcRole?: string;
  defaultRoutine?: string;
  roadStyleKind?: RoadStyleKind;
  summary: string;
}

export const ALL_PREBUILT_ASSETS: ReadonlyArray<PrebuiltAssetSpec> = [
  {
    "id": "keep-wooden-motte",
    "name": "Wooden Motte Keep",
    "group": "building",
    "subcategory": "Royal & Keeps",
    "publicRelativePath": "assets/library/buildings/keep-wooden-motte.svg",
    "assetPath": "./assets/library/buildings/keep-wooden-motte.svg",
    "subject": "modest medieval wooden motte-and-bailey timber keep tower with pitched shingle roof, stockade parapet, and arched oak gate",
    "category": "structure",
    "tier": 1,
    "scale": "town",
    "sizeCategory": "large",
    "recommendedScale": 1.45,
    "cost": {
      "ink": 0,
      "coins": 0,
      "supplies": 0
    },
    "housingSlots": 4,
    "visitYield": {
      "ink": 2,
      "coins": 3,
      "supplies": 2
    },
    "workRoles": [
      "ruler",
      "steward",
      "guard"
    ],
    "supportsRest": true,
    "concealsInside": true,
    "isMainBuilding": true,
    "summary": "Humble timber starter keep for founding a frontier town."
  },
  {
    "id": "keep-stone-tower",
    "name": "Baron's Stone Keep",
    "group": "building",
    "subcategory": "Royal & Keeps",
    "publicRelativePath": "assets/library/buildings/keep-stone-tower.svg",
    "assetPath": "./assets/library/buildings/keep-stone-tower.svg",
    "subject": "sturdy medieval square stone keep tower with crenellated battlements, heraldic banners, narrow lancet windows, and arched oak gatehouse",
    "category": "structure",
    "tier": 2,
    "scale": "town",
    "sizeCategory": "large",
    "recommendedScale": 1.55,
    "cost": {
      "ink": 18,
      "coins": 28,
      "supplies": 10
    },
    "housingSlots": 5,
    "visitYield": {
      "ink": 3,
      "coins": 4,
      "supplies": 2
    },
    "workRoles": [
      "ruler",
      "steward",
      "guard",
      "knight"
    ],
    "supportsRest": true,
    "concealsInside": true,
    "isMainBuilding": true,
    "summary": "Fortified stone baron's keep overlooking the settlement."
  },
  {
    "id": "keep-royal-castle",
    "name": "Royal Castle",
    "group": "building",
    "subcategory": "Royal & Keeps",
    "publicRelativePath": "assets/library/buildings/keep-royal-castle.svg",
    "assetPath": "./assets/library/buildings/keep-royal-castle.svg",
    "subject": "grand medieval stone royal castle keep with twin crenellated round towers, fluttering pennant flags, stone ramparts, and portcullis gatehouse",
    "category": "structure",
    "tier": 3,
    "scale": "city",
    "sizeCategory": "grand",
    "recommendedScale": 1.8,
    "cost": {
      "ink": 36,
      "coins": 58,
      "supplies": 20
    },
    "housingSlots": 8,
    "visitYield": {
      "ink": 4,
      "coins": 6,
      "supplies": 3
    },
    "workRoles": [
      "ruler",
      "steward",
      "knight",
      "guard"
    ],
    "supportsRest": true,
    "concealsInside": true,
    "isMainBuilding": true,
    "summary": "Commanding royal castle anchoring a thriving medieval city."
  },
  {
    "id": "keep-grand-citadel",
    "name": "Grand Citadel",
    "group": "building",
    "subcategory": "Royal & Keeps",
    "publicRelativePath": "assets/library/buildings/keep-grand-citadel.svg",
    "assetPath": "./assets/library/buildings/keep-grand-citadel.svg",
    "subject": "fortified monumental medieval stone citadel fortress with central keep, four flanking turrets, arched bridge gatehouse, and royal banners",
    "category": "structure",
    "tier": 4,
    "scale": "city",
    "sizeCategory": "grand",
    "recommendedScale": 1.95,
    "cost": {
      "ink": 58,
      "coins": 95,
      "supplies": 35
    },
    "housingSlots": 10,
    "visitYield": {
      "ink": 5,
      "coins": 8,
      "supplies": 4
    },
    "workRoles": [
      "ruler",
      "steward",
      "knight",
      "guard",
      "scribe"
    ],
    "supportsRest": true,
    "concealsInside": true,
    "isMainBuilding": true,
    "summary": "Tiered stone citadel seat of a regional sovereign."
  },
  {
    "id": "keep-imperial-palace",
    "name": "Imperial Palace",
    "group": "building",
    "subcategory": "Royal & Keeps",
    "publicRelativePath": "assets/library/buildings/keep-imperial-palace.svg",
    "assetPath": "./assets/library/buildings/keep-imperial-palace.svg",
    "subject": "ornate monumental medieval royal palace cathedral-castle with tall slender spires, grand rose portal, domed central pavilion, and royal banners",
    "category": "structure",
    "tier": 5,
    "scale": "city",
    "sizeCategory": "grand",
    "recommendedScale": 2.1,
    "cost": {
      "ink": 90,
      "coins": 150,
      "supplies": 55
    },
    "housingSlots": 12,
    "visitYield": {
      "ink": 7,
      "coins": 11,
      "supplies": 5
    },
    "workRoles": [
      "ruler",
      "steward",
      "noble",
      "scribe",
      "knight"
    ],
    "supportsRest": true,
    "concealsInside": true,
    "isMainBuilding": true,
    "summary": "Pinnacle imperial palace crowning a continent-spanning realm."
  },
  {
    "id": "lords-manor",
    "name": "Lord's Manor",
    "group": "building",
    "subcategory": "Royal & Keeps",
    "publicRelativePath": "assets/library/buildings/lords-manor.svg",
    "assetPath": "./assets/library/buildings/lords-manor.svg",
    "subject": "prosperous medieval stone and half-timbered noble manor house with steep gabled roof, twin chimneys, bay windows, and arched porch",
    "category": "structure",
    "tier": 2,
    "scale": "town",
    "sizeCategory": "large",
    "recommendedScale": 1.35,
    "cost": {
      "ink": 22,
      "coins": 38,
      "supplies": 12
    },
    "housingSlots": 6,
    "visitYield": {
      "ink": 2,
      "coins": 5,
      "supplies": 1
    },
    "workRoles": [
      "noble",
      "steward",
      "scribe"
    ],
    "supportsRest": true,
    "concealsInside": true,
    "isMainBuilding": true,
    "summary": "Stately noble manor providing high housing and tax tribute."
  },
  {
    "id": "town-hall",
    "name": "Town Hall",
    "group": "building",
    "subcategory": "Royal & Keeps",
    "publicRelativePath": "assets/library/buildings/town-hall.svg",
    "assetPath": "./assets/library/buildings/town-hall.svg",
    "subject": "medieval stone and timber town hall civic building with gabled roof, central wooden clock belfry spire, hanging banner, and double arched doors",
    "category": "structure",
    "tier": 2,
    "scale": "city",
    "sizeCategory": "large",
    "recommendedScale": 1.4,
    "cost": {
      "ink": 20,
      "coins": 32,
      "supplies": 10
    },
    "housingSlots": 2,
    "visitYield": {
      "ink": 3,
      "coins": 4,
      "supplies": 0
    },
    "workRoles": [
      "steward",
      "scribe",
      "messenger"
    ],
    "supportsRest": false,
    "concealsInside": true,
    "summary": "Civic hall where charters, decrees, and ledgers are kept."
  },
  {
    "id": "guildhall-grand",
    "name": "Grand Guildhall",
    "group": "building",
    "subcategory": "Royal & Keeps",
    "publicRelativePath": "assets/library/buildings/guildhall-grand.svg",
    "assetPath": "./assets/library/buildings/guildhall-grand.svg",
    "subject": "ornate three-story medieval merchant guildhall with carved timber facade, stepped stone gable, guild banners, and wide arched entry",
    "category": "structure",
    "tier": 3,
    "scale": "city",
    "sizeCategory": "large",
    "recommendedScale": 1.45,
    "cost": {
      "ink": 28,
      "coins": 46,
      "supplies": 14
    },
    "housingSlots": 3,
    "visitYield": {
      "ink": 3,
      "coins": 6,
      "supplies": 1
    },
    "workRoles": [
      "merchant",
      "scribe",
      "steward",
      "clockmaker"
    ],
    "supportsRest": false,
    "concealsInside": true,
    "summary": "Prestigious guildhall uniting the town's master artisans."
  },
  {
    "id": "peasant-hut",
    "name": "Peasant Hut",
    "group": "building",
    "subcategory": "Housing",
    "publicRelativePath": "assets/library/buildings/peasant-hut.svg",
    "assetPath": "./assets/library/buildings/peasant-hut.svg",
    "subject": "humble small medieval wattle-and-daub peasant hut with rounded thatched roof, small chimney, and low wooden plank door",
    "category": "structure",
    "tier": 1,
    "scale": "town",
    "sizeCategory": "small",
    "recommendedScale": 0.78,
    "cost": {
      "ink": 6,
      "coins": 8,
      "supplies": 2
    },
    "housingSlots": 2,
    "supportsRest": true,
    "concealsInside": true,
    "summary": "Simple thatched dwelling housing 2 townsfolk."
  },
  {
    "id": "timber-cottage",
    "name": "Half-Timbered Cottage",
    "group": "building",
    "subcategory": "Housing",
    "publicRelativePath": "assets/library/buildings/timber-cottage.svg",
    "assetPath": "./assets/library/buildings/timber-cottage.svg",
    "subject": "cozy medieval half-timbered village cottage with steep thatched pitched roof, stone chimney, shuttered windows, and wooden door",
    "category": "structure",
    "tier": 1,
    "scale": "town",
    "sizeCategory": "medium",
    "recommendedScale": 0.95,
    "cost": {
      "ink": 9,
      "coins": 13,
      "supplies": 4
    },
    "housingSlots": 3,
    "supportsRest": true,
    "concealsInside": true,
    "summary": "Warm timber-framed cottage housing 3 villagers."
  },
  {
    "id": "stone-cottage",
    "name": "Stone Chimney Cottage",
    "group": "building",
    "subcategory": "Housing",
    "publicRelativePath": "assets/library/buildings/stone-cottage.svg",
    "assetPath": "./assets/library/buildings/stone-cottage.svg",
    "subject": "sturdy medieval fieldstone village house with shingled gabled roof, wide stone hearth chimney, wooden shutters, and arched doorway",
    "category": "structure",
    "tier": 1,
    "scale": "town",
    "sizeCategory": "medium",
    "recommendedScale": 0.96,
    "cost": {
      "ink": 10,
      "coins": 15,
      "supplies": 5
    },
    "housingSlots": 3,
    "supportsRest": true,
    "concealsInside": true,
    "summary": "Solid stone cottage built to weather every winter."
  },
  {
    "id": "thatched-longhouse",
    "name": "Thatched Longhouse",
    "group": "building",
    "subcategory": "Housing",
    "publicRelativePath": "assets/library/buildings/thatched-longhouse.svg",
    "assetPath": "./assets/library/buildings/thatched-longhouse.svg",
    "subject": "wide medieval timber-framed longhouse hall with sweeping thatched roof, smoke vents, carved beams, and central plank doorway",
    "category": "structure",
    "tier": 1,
    "scale": "town",
    "sizeCategory": "large",
    "recommendedScale": 1.22,
    "cost": {
      "ink": 14,
      "coins": 20,
      "supplies": 7
    },
    "housingSlots": 5,
    "supportsRest": true,
    "concealsInside": true,
    "summary": "Spacious communal longhouse sheltering 5 settlers."
  },
  {
    "id": "flower-cottage",
    "name": "Gabled Garden Cottage",
    "group": "building",
    "subcategory": "Housing",
    "publicRelativePath": "assets/library/buildings/flower-cottage.svg",
    "assetPath": "./assets/library/buildings/flower-cottage.svg",
    "subject": "quaint two-story medieval timber cottage with overhanging upper story, flower window boxes, tiled roof, and carved porch door",
    "category": "structure",
    "tier": 2,
    "scale": "town",
    "sizeCategory": "medium",
    "recommendedScale": 1,
    "cost": {
      "ink": 12,
      "coins": 18,
      "supplies": 5
    },
    "housingSlots": 4,
    "supportsRest": true,
    "concealsInside": true,
    "summary": "Charming two-story family cottage with blooming sills."
  },
  {
    "id": "merchant-townhouse",
    "name": "Merchant Townhouse",
    "group": "building",
    "subcategory": "Housing",
    "publicRelativePath": "assets/library/buildings/merchant-townhouse.svg",
    "assetPath": "./assets/library/buildings/merchant-townhouse.svg",
    "subject": "tall narrow three-story medieval city merchant townhouse with jetty overhang, steep tiled gable roof, leaded windows, and arched door",
    "category": "structure",
    "tier": 2,
    "scale": "city",
    "sizeCategory": "medium",
    "recommendedScale": 1.08,
    "cost": {
      "ink": 16,
      "coins": 26,
      "supplies": 6
    },
    "housingSlots": 5,
    "visitYield": {
      "ink": 0,
      "coins": 2,
      "supplies": 0
    },
    "supportsRest": true,
    "concealsInside": true,
    "summary": "Prosperous urban townhouse housing 5 citizens."
  },
  {
    "id": "noble-villa",
    "name": "Noble Stone Townhouse",
    "group": "building",
    "subcategory": "Housing",
    "publicRelativePath": "assets/library/buildings/noble-villa.svg",
    "assetPath": "./assets/library/buildings/noble-villa.svg",
    "subject": "elegant medieval stone noble residence with arched stone balcony, tall chimney stacks, steep slate roof, and wrought-iron gate",
    "category": "structure",
    "tier": 3,
    "scale": "city",
    "sizeCategory": "large",
    "recommendedScale": 1.25,
    "cost": {
      "ink": 22,
      "coins": 36,
      "supplies": 9
    },
    "housingSlots": 6,
    "visitYield": {
      "ink": 1,
      "coins": 3,
      "supplies": 0
    },
    "supportsRest": true,
    "concealsInside": true,
    "summary": "Refined stone residence for wealthy burgesses and nobles."
  },
  {
    "id": "row-houses",
    "name": "Timber Row Houses",
    "group": "building",
    "subcategory": "Housing",
    "publicRelativePath": "assets/library/buildings/row-houses.svg",
    "assetPath": "./assets/library/buildings/row-houses.svg",
    "subject": "pair of attached two-story medieval half-timbered town row houses with twin steep gabled roofs, double chimneys, and twin wooden doors",
    "category": "structure",
    "tier": 2,
    "scale": "city",
    "sizeCategory": "large",
    "recommendedScale": 1.28,
    "cost": {
      "ink": 18,
      "coins": 28,
      "supplies": 8
    },
    "housingSlots": 6,
    "supportsRest": true,
    "concealsInside": true,
    "summary": "Dense pair of adjoining cottages housing 6 townsfolk."
  },
  {
    "id": "forester-cabin",
    "name": "Woodland Forester Cabin",
    "group": "building",
    "subcategory": "Housing",
    "publicRelativePath": "assets/library/buildings/forester-cabin.svg",
    "assetPath": "./assets/library/buildings/forester-cabin.svg",
    "subject": "rustic medieval stacked-log woodcutter cabin with steep shingled roof, stacked firewood pile by the wall, stone chimney, and wooden door",
    "category": "structure",
    "tier": 1,
    "scale": "town",
    "sizeCategory": "medium",
    "recommendedScale": 0.92,
    "cost": {
      "ink": 9,
      "coins": 12,
      "supplies": 4
    },
    "housingSlots": 2,
    "visitYield": {
      "ink": 0,
      "coins": 1,
      "supplies": 2
    },
    "workRoles": [
      "woodcutter",
      "scout",
      "fletcher"
    ],
    "supportsRest": true,
    "concealsInside": true,
    "summary": "Forest-edge cabin housing woodsmen and timber gatherers."
  },
  {
    "id": "shepherd-croft",
    "name": "Hillside Shepherd Croft",
    "group": "building",
    "subcategory": "Housing",
    "publicRelativePath": "assets/library/buildings/shepherd-croft.svg",
    "assetPath": "./assets/library/buildings/shepherd-croft.svg",
    "subject": "cozy low medieval stone hillside croft house with turf-and-thatch roof, stone sheepfold wall, chimney, and wooden door",
    "category": "structure",
    "tier": 1,
    "scale": "town",
    "sizeCategory": "medium",
    "recommendedScale": 0.94,
    "cost": {
      "ink": 9,
      "coins": 12,
      "supplies": 4
    },
    "housingSlots": 2,
    "visitYield": {
      "ink": 0,
      "coins": 1,
      "supplies": 2
    },
    "workRoles": [
      "shepherd",
      "farmer"
    ],
    "supportsRest": true,
    "concealsInside": true,
    "summary": "Pastoral stone croft for highland shepherds."
  },
  {
    "id": "fisherman-shack",
    "name": "Coastal Fisherman Hut",
    "group": "building",
    "subcategory": "Housing",
    "publicRelativePath": "assets/library/buildings/fisherman-shack.svg",
    "assetPath": "./assets/library/buildings/fisherman-shack.svg",
    "subject": "weathered wooden medieval fisherman stilt hut with shingled roof, hanging drying fishing nets, timber porch, and plank doorway",
    "category": "structure",
    "tier": 1,
    "scale": "town",
    "sizeCategory": "small",
    "recommendedScale": 0.88,
    "cost": {
      "ink": 8,
      "coins": 11,
      "supplies": 3
    },
    "housingSlots": 2,
    "visitYield": {
      "ink": 0,
      "coins": 1,
      "supplies": 3
    },
    "workRoles": [
      "fisherman",
      "sailor"
    ],
    "supportsRest": true,
    "concealsInside": true,
    "summary": "Waterside shack supplying fresh catch and housing."
  },
  {
    "id": "tenement-hall",
    "name": "City Boarding Hall",
    "group": "building",
    "subcategory": "Housing",
    "publicRelativePath": "assets/library/buildings/tenement-hall.svg",
    "assetPath": "./assets/library/buildings/tenement-hall.svg",
    "subject": "large three-story timber-framed medieval city boarding house with dormer windows, twin brick chimneys, and wide arched doorway",
    "category": "structure",
    "tier": 3,
    "scale": "city",
    "sizeCategory": "large",
    "recommendedScale": 1.32,
    "cost": {
      "ink": 24,
      "coins": 38,
      "supplies": 10
    },
    "housingSlots": 8,
    "supportsRest": true,
    "concealsInside": true,
    "summary": "Bustling multi-story boarding hall housing 8 townsfolk."
  },
  {
    "id": "wheat-farm",
    "name": "Wheat Farmstead",
    "group": "building",
    "subcategory": "Food & Farms",
    "publicRelativePath": "assets/library/buildings/wheat-farm.svg",
    "assetPath": "./assets/library/buildings/wheat-farm.svg",
    "subject": "medieval timber farmstead barn with pitched thatched roof, hayloft window, low split-rail fence, and bundled golden wheat sheaves outside",
    "category": "structure",
    "tier": 1,
    "scale": "town",
    "sizeCategory": "large",
    "recommendedScale": 1.25,
    "cost": {
      "ink": 10,
      "coins": 14,
      "supplies": 2
    },
    "housingSlots": 2,
    "visitYield": {
      "ink": 0,
      "coins": 1,
      "supplies": 5
    },
    "workRoles": [
      "farmer",
      "miller"
    ],
    "supportsRest": true,
    "concealsInside": true,
    "summary": "Staple grain farmstead producing steady food supplies."
  },
  {
    "id": "windmill-timber",
    "name": "Timber Post Windmill",
    "group": "building",
    "subcategory": "Food & Farms",
    "publicRelativePath": "assets/library/buildings/windmill-timber.svg",
    "assetPath": "./assets/library/buildings/windmill-timber.svg",
    "subject": "medieval wooden post windmill mounted on timber trestle base with pitched roof and four tall lattice cloth sails",
    "category": "structure",
    "tier": 1,
    "scale": "town",
    "sizeCategory": "medium",
    "recommendedScale": 1.15,
    "cost": {
      "ink": 12,
      "coins": 18,
      "supplies": 4
    },
    "housingSlots": 0,
    "visitYield": {
      "ink": 0,
      "coins": 2,
      "supplies": 4
    },
    "workRoles": [
      "miller",
      "farmer"
    ],
    "supportsRest": false,
    "concealsInside": true,
    "summary": "Wind-powered mill grinding harvested grain into flour."
  },
  {
    "id": "windmill-stone",
    "name": "Stone Tower Windmill",
    "group": "building",
    "subcategory": "Food & Farms",
    "publicRelativePath": "assets/library/buildings/windmill-stone.svg",
    "assetPath": "./assets/library/buildings/windmill-stone.svg",
    "subject": "tall tapered round medieval stone tower windmill with conical shingled cap, small wooden door, and four wide lattice sails",
    "category": "structure",
    "tier": 2,
    "scale": "town",
    "sizeCategory": "large",
    "recommendedScale": 1.28,
    "cost": {
      "ink": 18,
      "coins": 28,
      "supplies": 6
    },
    "housingSlots": 1,
    "visitYield": {
      "ink": 1,
      "coins": 3,
      "supplies": 6
    },
    "workRoles": [
      "miller",
      "baker"
    ],
    "supportsRest": true,
    "concealsInside": true,
    "summary": "High-capacity stone windmill boosting town food output."
  },
  {
    "id": "watermill",
    "name": "Riverside Watermill",
    "group": "building",
    "subcategory": "Food & Farms",
    "publicRelativePath": "assets/library/buildings/watermill.svg",
    "assetPath": "./assets/library/buildings/watermill.svg",
    "subject": "medieval timber-and-stone watermill house with steep shingled roof, tall chimney, and large wooden paddle waterwheel on the side",
    "category": "structure",
    "tier": 2,
    "scale": "town",
    "sizeCategory": "large",
    "recommendedScale": 1.22,
    "cost": {
      "ink": 16,
      "coins": 24,
      "supplies": 6
    },
    "housingSlots": 1,
    "visitYield": {
      "ink": 1,
      "coins": 2,
      "supplies": 5
    },
    "workRoles": [
      "miller",
      "carpenter"
    ],
    "supportsRest": true,
    "concealsInside": true,
    "summary": "Waterwheel mill churning grain beside streams and coasts."
  },
  {
    "id": "bakery",
    "name": "Village Bakery",
    "group": "building",
    "subcategory": "Food & Farms",
    "publicRelativePath": "assets/library/buildings/bakery.svg",
    "assetPath": "./assets/library/buildings/bakery.svg",
    "subject": "medieval stone and timber bakery shop exterior with domed brick bread oven chimney, display shutter shelf of loaves, and arched doorway",
    "category": "structure",
    "tier": 1,
    "scale": "town",
    "sizeCategory": "medium",
    "recommendedScale": 1,
    "cost": {
      "ink": 12,
      "coins": 18,
      "supplies": 4
    },
    "housingSlots": 1,
    "visitYield": {
      "ink": 0,
      "coins": 3,
      "supplies": 4
    },
    "workRoles": [
      "baker"
    ],
    "supportsRest": true,
    "concealsInside": true,
    "summary": "Warm hearth bakery turning grain into crusty loaves and coins."
  },
  {
    "id": "granary",
    "name": "Town Granary",
    "group": "building",
    "subcategory": "Food & Farms",
    "publicRelativePath": "assets/library/buildings/granary.svg",
    "assetPath": "./assets/library/buildings/granary.svg",
    "subject": "elevated medieval timber-and-stone grain storehouse barn set on staddle stones with steep shingled roof, hoist beam, and heavy double doors",
    "category": "structure",
    "tier": 1,
    "scale": "town",
    "sizeCategory": "medium",
    "recommendedScale": 1.08,
    "cost": {
      "ink": 12,
      "coins": 18,
      "supplies": 3
    },
    "housingSlots": 0,
    "visitYield": {
      "ink": 0,
      "coins": 1,
      "supplies": 4
    },
    "workRoles": [
      "farmer",
      "miller",
      "steward"
    ],
    "supportsRest": false,
    "concealsInside": true,
    "summary": "Dry elevated storehouse safeguarding the harvest surplus."
  },
  {
    "id": "dairy-barn",
    "name": "Dairy & Livestock Barn",
    "group": "building",
    "subcategory": "Food & Farms",
    "publicRelativePath": "assets/library/buildings/dairy-barn.svg",
    "assetPath": "./assets/library/buildings/dairy-barn.svg",
    "subject": "wide medieval timber livestock barn with open hayloft gable, pitched roof, wooden milk churns outside, and wide hinged barn doors",
    "category": "structure",
    "tier": 1,
    "scale": "town",
    "sizeCategory": "large",
    "recommendedScale": 1.22,
    "cost": {
      "ink": 13,
      "coins": 19,
      "supplies": 4
    },
    "housingSlots": 1,
    "visitYield": {
      "ink": 0,
      "coins": 2,
      "supplies": 5
    },
    "workRoles": [
      "farmer",
      "shepherd"
    ],
    "supportsRest": false,
    "concealsInside": true,
    "summary": "Pasture barn supplying milk, butter, and hearth provisions."
  },
  {
    "id": "orchard-house",
    "name": "Orchard Cider House",
    "group": "building",
    "subcategory": "Food & Farms",
    "publicRelativePath": "assets/library/buildings/orchard-house.svg",
    "assetPath": "./assets/library/buildings/orchard-house.svg",
    "subject": "quaint medieval timber orchard gardener shed with shingled roof, wooden cider press barrel, apple crates, and flanked fruit trees",
    "category": "structure",
    "tier": 1,
    "scale": "town",
    "sizeCategory": "medium",
    "recommendedScale": 1.1,
    "cost": {
      "ink": 11,
      "coins": 16,
      "supplies": 3
    },
    "housingSlots": 1,
    "visitYield": {
      "ink": 0,
      "coins": 2,
      "supplies": 4
    },
    "workRoles": [
      "gardener",
      "farmer",
      "brewer"
    ],
    "supportsRest": true,
    "concealsInside": true,
    "summary": "Sunlit fruit orchard house yielding apples and cider."
  },
  {
    "id": "vineyard-press",
    "name": "Stone Vineyard Winery",
    "group": "building",
    "subcategory": "Food & Farms",
    "publicRelativePath": "assets/library/buildings/vineyard-press.svg",
    "assetPath": "./assets/library/buildings/vineyard-press.svg",
    "subject": "rustic medieval stone vineyard press house with terracotta tiled roof, arched cellar doorway, oak wine barrels, and trellised grape vines",
    "category": "structure",
    "tier": 2,
    "scale": "town",
    "sizeCategory": "large",
    "recommendedScale": 1.18,
    "cost": {
      "ink": 16,
      "coins": 26,
      "supplies": 5
    },
    "housingSlots": 1,
    "visitYield": {
      "ink": 1,
      "coins": 4,
      "supplies": 3
    },
    "workRoles": [
      "gardener",
      "brewer",
      "merchant"
    ],
    "supportsRest": false,
    "concealsInside": true,
    "summary": "Hillside winery pressing fine vintages for trade and feasts."
  },
  {
    "id": "apiary-hives",
    "name": "Beekeeper's Apiary",
    "group": "building",
    "subcategory": "Food & Farms",
    "publicRelativePath": "assets/library/buildings/apiary-hives.svg",
    "assetPath": "./assets/library/buildings/apiary-hives.svg",
    "subject": "small rustic wooden medieval beekeeper shelter with pitched shingle roof, woven straw bee skep hives on wooden bench, and honey jars",
    "category": "structure",
    "tier": 1,
    "scale": "town",
    "sizeCategory": "small",
    "recommendedScale": 0.85,
    "cost": {
      "ink": 8,
      "coins": 12,
      "supplies": 2
    },
    "housingSlots": 0,
    "visitYield": {
      "ink": 1,
      "coins": 2,
      "supplies": 2
    },
    "workRoles": [
      "beekeeper",
      "gardener",
      "herbalist"
    ],
    "supportsRest": false,
    "concealsInside": true,
    "summary": "Humming apiary producing wax seals, honey, and mead."
  },
  {
    "id": "blacksmith-forge",
    "name": "Blacksmith Forge",
    "group": "building",
    "subcategory": "Workshops",
    "publicRelativePath": "assets/library/buildings/blacksmith-forge.svg",
    "assetPath": "./assets/library/buildings/blacksmith-forge.svg",
    "subject": "medieval stone blacksmith forge workshop exterior with tall smoking chimney, open timber forge lean-to, iron anvil outside, and arched doorway",
    "category": "structure",
    "tier": 1,
    "scale": "town",
    "sizeCategory": "medium",
    "recommendedScale": 1.08,
    "cost": {
      "ink": 14,
      "coins": 22,
      "supplies": 5
    },
    "housingSlots": 1,
    "visitYield": {
      "ink": 1,
      "coins": 4,
      "supplies": 1
    },
    "workRoles": [
      "blacksmith",
      "armorer"
    ],
    "supportsRest": false,
    "concealsInside": true,
    "summary": "Glowing smithy forging iron tools, hinges, and blades."
  },
  {
    "id": "carpenter-workshop",
    "name": "Carpenter Workshop",
    "group": "building",
    "subcategory": "Workshops",
    "publicRelativePath": "assets/library/buildings/carpenter-workshop.svg",
    "assetPath": "./assets/library/buildings/carpenter-workshop.svg",
    "subject": "medieval timber carpenter workshop building with pitched wood-shingle roof, stacked planks under side eaves, workbench, and wide barn door",
    "category": "structure",
    "tier": 1,
    "scale": "town",
    "sizeCategory": "medium",
    "recommendedScale": 1.05,
    "cost": {
      "ink": 12,
      "coins": 18,
      "supplies": 4
    },
    "housingSlots": 1,
    "visitYield": {
      "ink": 1,
      "coins": 3,
      "supplies": 2
    },
    "workRoles": [
      "carpenter",
      "woodcutter"
    ],
    "supportsRest": false,
    "concealsInside": true,
    "summary": "Skilled joinery turning felled logs into sturdy beams."
  },
  {
    "id": "sawmill",
    "name": "Timber Sawmill",
    "group": "building",
    "subcategory": "Workshops",
    "publicRelativePath": "assets/library/buildings/sawmill.svg",
    "assetPath": "./assets/library/buildings/sawmill.svg",
    "subject": "long open-sided medieval wooden sawmill shed with pitched timber roof, large saw frame, and neatly stacked round felled timber logs",
    "category": "structure",
    "tier": 1,
    "scale": "town",
    "sizeCategory": "large",
    "recommendedScale": 1.2,
    "cost": {
      "ink": 14,
      "coins": 20,
      "supplies": 5
    },
    "housingSlots": 0,
    "visitYield": {
      "ink": 1,
      "coins": 3,
      "supplies": 3
    },
    "workRoles": [
      "woodcutter",
      "carpenter"
    ],
    "supportsRest": false,
    "concealsInside": true,
    "summary": "Lumber yard milling forest logs into building planks."
  },
  {
    "id": "stone-mason",
    "name": "Stonemason Yard",
    "group": "building",
    "subcategory": "Workshops",
    "publicRelativePath": "assets/library/buildings/stone-mason.svg",
    "assetPath": "./assets/library/buildings/stone-mason.svg",
    "subject": "medieval stonecutter workshop shed with heavy timber A-frame lifting crane, carved ashlar stone blocks, arch keystone, and doorway",
    "category": "structure",
    "tier": 1,
    "scale": "town",
    "sizeCategory": "medium",
    "recommendedScale": 1.1,
    "cost": {
      "ink": 14,
      "coins": 22,
      "supplies": 5
    },
    "housingSlots": 0,
    "visitYield": {
      "ink": 1,
      "coins": 4,
      "supplies": 2
    },
    "workRoles": [
      "stonemason",
      "miner"
    ],
    "supportsRest": false,
    "concealsInside": true,
    "summary": "Masonry yard dressing quarry stone for walls and keeps."
  },
  {
    "id": "quarry-works",
    "name": "Stone Quarry Hoist",
    "group": "building",
    "subcategory": "Workshops",
    "publicRelativePath": "assets/library/buildings/quarry-works.svg",
    "assetPath": "./assets/library/buildings/quarry-works.svg",
    "subject": "medieval hillside stone quarry rock face with stepped cut ledges, heavy wooden crane pulley boom, timber tool shed, and stone blocks",
    "category": "structure",
    "tier": 1,
    "scale": "town",
    "sizeCategory": "large",
    "recommendedScale": 1.3,
    "cost": {
      "ink": 16,
      "coins": 24,
      "supplies": 6
    },
    "housingSlots": 0,
    "visitYield": {
      "ink": 1,
      "coins": 4,
      "supplies": 3
    },
    "workRoles": [
      "miner",
      "stonemason"
    ],
    "supportsRest": false,
    "concealsInside": true,
    "summary": "Open rock quarry extracting cut stone for grand projects."
  },
  {
    "id": "mine-entrance",
    "name": "Mountain Mine Shaft",
    "group": "building",
    "subcategory": "Workshops",
    "publicRelativePath": "assets/library/buildings/mine-entrance.svg",
    "assetPath": "./assets/library/buildings/mine-entrance.svg",
    "subject": "timber-braced medieval hillside mine tunnel entrance set into rocky cliff with wooden minecart rails, hanging lantern, and ore pile",
    "category": "structure",
    "tier": 1,
    "scale": "town",
    "sizeCategory": "medium",
    "recommendedScale": 1.12,
    "cost": {
      "ink": 15,
      "coins": 25,
      "supplies": 6
    },
    "housingSlots": 0,
    "visitYield": {
      "ink": 1,
      "coins": 5,
      "supplies": 1
    },
    "workRoles": [
      "miner",
      "blacksmith"
    ],
    "supportsRest": false,
    "concealsInside": true,
    "summary": "Timber-propped mine shaft yielding iron and silver ore."
  },
  {
    "id": "smeltery-foundry",
    "name": "Iron Foundry",
    "group": "building",
    "subcategory": "Workshops",
    "publicRelativePath": "assets/library/buildings/smeltery-foundry.svg",
    "assetPath": "./assets/library/buildings/smeltery-foundry.svg",
    "subject": "heavy fortified medieval stone blast-furnace smeltery building with twin tall brick chimneys, bellows house, and iron ingot stacks",
    "category": "structure",
    "tier": 2,
    "scale": "city",
    "sizeCategory": "large",
    "recommendedScale": 1.24,
    "cost": {
      "ink": 20,
      "coins": 34,
      "supplies": 8
    },
    "housingSlots": 0,
    "visitYield": {
      "ink": 2,
      "coins": 6,
      "supplies": 1
    },
    "workRoles": [
      "blacksmith",
      "miner"
    ],
    "supportsRest": false,
    "concealsInside": true,
    "summary": "Roaring stone foundry refining raw ore into iron bars."
  },
  {
    "id": "tannery",
    "name": "Leather Tannery",
    "group": "building",
    "subcategory": "Workshops",
    "publicRelativePath": "assets/library/buildings/tannery.svg",
    "assetPath": "./assets/library/buildings/tannery.svg",
    "subject": "medieval half-timbered leather tannery workshop with wooden tanning vats, stretched hide drying frames outside, chimney, and plank door",
    "category": "structure",
    "tier": 1,
    "scale": "town",
    "sizeCategory": "medium",
    "recommendedScale": 1.04,
    "cost": {
      "ink": 12,
      "coins": 18,
      "supplies": 4
    },
    "housingSlots": 1,
    "visitYield": {
      "ink": 1,
      "coins": 3,
      "supplies": 2
    },
    "workRoles": [
      "tanner",
      "tailor"
    ],
    "supportsRest": false,
    "concealsInside": true,
    "summary": "Tannery curing hides for boots, saddles, and parchment."
  },
  {
    "id": "tailor-weaver",
    "name": "Tailor & Loom Shop",
    "group": "building",
    "subcategory": "Workshops",
    "publicRelativePath": "assets/library/buildings/tailor-weaver.svg",
    "assetPath": "./assets/library/buildings/tailor-weaver.svg",
    "subject": "charming two-story medieval half-timbered tailor shop with hanging shears signboard, striped window awning, bolt rolls, and doorway",
    "category": "structure",
    "tier": 1,
    "scale": "town",
    "sizeCategory": "medium",
    "recommendedScale": 1,
    "cost": {
      "ink": 12,
      "coins": 20,
      "supplies": 4
    },
    "housingSlots": 1,
    "visitYield": {
      "ink": 1,
      "coins": 4,
      "supplies": 1
    },
    "workRoles": [
      "tailor"
    ],
    "supportsRest": true,
    "concealsInside": true,
    "summary": "Weaving workshop crafting cloaks, tunics, and heraldic banners."
  },
  {
    "id": "pottery-kiln",
    "name": "Potter's Kiln Workshop",
    "group": "building",
    "subcategory": "Workshops",
    "publicRelativePath": "assets/library/buildings/pottery-kiln.svg",
    "assetPath": "./assets/library/buildings/pottery-kiln.svg",
    "subject": "medieval clay-plaster potter workshop with round domed brick firing kiln beside it, stacked clay jars and amphorae, and wooden door",
    "category": "structure",
    "tier": 1,
    "scale": "town",
    "sizeCategory": "medium",
    "recommendedScale": 1,
    "cost": {
      "ink": 11,
      "coins": 17,
      "supplies": 4
    },
    "housingSlots": 1,
    "visitYield": {
      "ink": 1,
      "coins": 3,
      "supplies": 2
    },
    "workRoles": [
      "potter"
    ],
    "supportsRest": false,
    "concealsInside": true,
    "summary": "Kiln workshop shaping clay vessels, tiles, and inkwells."
  },
  {
    "id": "market-stall-produce",
    "name": "Produce Market Stall",
    "group": "building",
    "subcategory": "Trade & Inns",
    "publicRelativePath": "assets/library/buildings/market-stall-produce.svg",
    "assetPath": "./assets/library/buildings/market-stall-produce.svg",
    "subject": "empty medieval wooden market stall exterior with pitched canvas canopy roof, timber corner posts, display counter with woven baskets and crates",
    "category": "structure",
    "tier": 1,
    "scale": "town",
    "sizeCategory": "small",
    "recommendedScale": 0.82,
    "cost": {
      "ink": 7,
      "coins": 12,
      "supplies": 2
    },
    "housingSlots": 0,
    "visitYield": {
      "ink": 0,
      "coins": 3,
      "supplies": 2
    },
    "workRoles": [
      "merchant",
      "farmer",
      "baker"
    ],
    "supportsRest": false,
    "concealsInside": false,
    "summary": "Open-air village stall bustling with fresh produce trade."
  },
  {
    "id": "market-stall-cloth",
    "name": "Silk & Spice Stall",
    "group": "building",
    "subcategory": "Trade & Inns",
    "publicRelativePath": "assets/library/buildings/market-stall-cloth.svg",
    "assetPath": "./assets/library/buildings/market-stall-cloth.svg",
    "subject": "empty ornate medieval merchant bazaar booth with scalloped cloth awning canopy, timber posts, draped fabric rolls, spice jars, and hanging lantern",
    "category": "structure",
    "tier": 1,
    "scale": "town",
    "sizeCategory": "small",
    "recommendedScale": 0.84,
    "cost": {
      "ink": 8,
      "coins": 14,
      "supplies": 2
    },
    "housingSlots": 0,
    "visitYield": {
      "ink": 1,
      "coins": 4,
      "supplies": 0
    },
    "workRoles": [
      "merchant",
      "tailor"
    ],
    "supportsRest": false,
    "concealsInside": false,
    "summary": "Colorful bazaar stall trading spices, cloth, and ink pigments."
  },
  {
    "id": "grand-market-hall",
    "name": "Grand Market Hall",
    "group": "building",
    "subcategory": "Trade & Inns",
    "publicRelativePath": "assets/library/buildings/grand-market-hall.svg",
    "assetPath": "./assets/library/buildings/grand-market-hall.svg",
    "subject": "grand medieval covered stone arcade market hall with tall pitched timber roof, arched open colonnade ground floor, and clock gable",
    "category": "structure",
    "tier": 3,
    "scale": "city",
    "sizeCategory": "grand",
    "recommendedScale": 1.5,
    "cost": {
      "ink": 26,
      "coins": 45,
      "supplies": 10
    },
    "housingSlots": 0,
    "visitYield": {
      "ink": 2,
      "coins": 7,
      "supplies": 3
    },
    "workRoles": [
      "merchant",
      "baker",
      "tailor",
      "steward"
    ],
    "supportsRest": false,
    "concealsInside": true,
    "summary": "Bustling covered market arcade anchoring a city's commerce."
  },
  {
    "id": "tavern-inn",
    "name": "Hearthside Tavern",
    "group": "building",
    "subcategory": "Trade & Inns",
    "publicRelativePath": "assets/library/buildings/tavern-inn.svg",
    "assetPath": "./assets/library/buildings/tavern-inn.svg",
    "subject": "cozy two-story medieval half-timbered tavern inn exterior with steep shingled roof, stone chimney, hanging tankard signboard, and arched oak door",
    "category": "structure",
    "tier": 1,
    "scale": "town",
    "sizeCategory": "medium",
    "recommendedScale": 1.12,
    "cost": {
      "ink": 14,
      "coins": 22,
      "supplies": 5
    },
    "housingSlots": 3,
    "visitYield": {
      "ink": 1,
      "coins": 4,
      "supplies": 1
    },
    "workRoles": [
      "tavernkeeper",
      "brewer",
      "bard"
    ],
    "supportsRest": true,
    "concealsInside": true,
    "summary": "Warm gathering tavern offering ale, lodging, and traveler gossip."
  },
  {
    "id": "grand-coaching-inn",
    "name": "Grand Coaching Inn",
    "group": "building",
    "subcategory": "Trade & Inns",
    "publicRelativePath": "assets/library/buildings/grand-coaching-inn.svg",
    "assetPath": "./assets/library/buildings/grand-coaching-inn.svg",
    "subject": "large prosperous two-story medieval half-timbered coaching inn with wide arched carriage entryway, dormer windows, hanging crest sign, and chimneys",
    "category": "structure",
    "tier": 2,
    "scale": "city",
    "sizeCategory": "large",
    "recommendedScale": 1.38,
    "cost": {
      "ink": 22,
      "coins": 36,
      "supplies": 8
    },
    "housingSlots": 6,
    "visitYield": {
      "ink": 2,
      "coins": 6,
      "supplies": 1
    },
    "workRoles": [
      "tavernkeeper",
      "merchant",
      "bard",
      "traveler"
    ],
    "supportsRest": true,
    "concealsInside": true,
    "summary": "Stately highway coaching inn hosting merchants and nobles."
  },
  {
    "id": "brewery-alehouse",
    "name": "Stone Brewery",
    "group": "building",
    "subcategory": "Trade & Inns",
    "publicRelativePath": "assets/library/buildings/brewery-alehouse.svg",
    "assetPath": "./assets/library/buildings/brewery-alehouse.svg",
    "subject": "sturdy medieval stone brewery hall with tall brick kiln chimney, wooden ale barrels stacked by the arched doorway, and hanging hop wreath",
    "category": "structure",
    "tier": 1,
    "scale": "town",
    "sizeCategory": "medium",
    "recommendedScale": 1.08,
    "cost": {
      "ink": 14,
      "coins": 22,
      "supplies": 5
    },
    "housingSlots": 1,
    "visitYield": {
      "ink": 1,
      "coins": 4,
      "supplies": 2
    },
    "workRoles": [
      "brewer",
      "tavernkeeper"
    ],
    "supportsRest": false,
    "concealsInside": true,
    "summary": "Malt brewery supplying casks of spiced ale across the realm."
  },
  {
    "id": "merchant-warehouse",
    "name": "Merchant Warehouse",
    "group": "building",
    "subcategory": "Trade & Inns",
    "publicRelativePath": "assets/library/buildings/merchant-warehouse.svg",
    "assetPath": "./assets/library/buildings/merchant-warehouse.svg",
    "subject": "tall heavy medieval stone-and-timber trade warehouse with projecting gable pulley hoist beam, shuttered loading bays, and double timber doors",
    "category": "structure",
    "tier": 2,
    "scale": "town",
    "sizeCategory": "large",
    "recommendedScale": 1.24,
    "cost": {
      "ink": 16,
      "coins": 26,
      "supplies": 6
    },
    "housingSlots": 0,
    "visitYield": {
      "ink": 1,
      "coins": 5,
      "supplies": 2
    },
    "workRoles": [
      "merchant",
      "sailor",
      "steward"
    ],
    "supportsRest": false,
    "concealsInside": true,
    "summary": "Capacious storehouse stacking crates, wool bales, and trade goods."
  },
  {
    "id": "bank-treasury",
    "name": "Royal Mint & Treasury",
    "group": "building",
    "subcategory": "Trade & Inns",
    "publicRelativePath": "assets/library/buildings/bank-treasury.svg",
    "assetPath": "./assets/library/buildings/bank-treasury.svg",
    "subject": "fortified classical-medieval cut-stone treasury counting house with iron-barred arched windows, carved crest pediment, and heavy ironbound gate",
    "category": "structure",
    "tier": 3,
    "scale": "city",
    "sizeCategory": "large",
    "recommendedScale": 1.28,
    "cost": {
      "ink": 26,
      "coins": 48,
      "supplies": 10
    },
    "housingSlots": 0,
    "visitYield": {
      "ink": 2,
      "coins": 8,
      "supplies": 0
    },
    "workRoles": [
      "steward",
      "merchant",
      "guard"
    ],
    "supportsRest": false,
    "concealsInside": true,
    "summary": "Vaulted stone treasury minting royal coin and safeguarding gold."
  },
  {
    "id": "watchtower-wood",
    "name": "Timber Watchtower",
    "group": "building",
    "subcategory": "Fortifications",
    "publicRelativePath": "assets/library/buildings/watchtower-wood.svg",
    "assetPath": "./assets/library/buildings/watchtower-wood.svg",
    "subject": "tall medieval wooden frontier watchtower on braced timber stilts with covered lookout platform, ladder, parapet railing, and pennant flag",
    "category": "structure",
    "tier": 1,
    "scale": "town",
    "sizeCategory": "small",
    "recommendedScale": 0.96,
    "cost": {
      "ink": 10,
      "coins": 14,
      "supplies": 4
    },
    "housingSlots": 1,
    "visitYield": {
      "ink": 1,
      "coins": 1,
      "supplies": 0
    },
    "workRoles": [
      "guard",
      "archer",
      "scout"
    ],
    "supportsRest": false,
    "concealsInside": false,
    "summary": "Elevated timber lookout watching approaches to the village."
  },
  {
    "id": "watchtower-stone",
    "name": "Stone Guard Tower",
    "group": "building",
    "subcategory": "Fortifications",
    "publicRelativePath": "assets/library/buildings/watchtower-stone.svg",
    "assetPath": "./assets/library/buildings/watchtower-stone.svg",
    "subject": "tall cylindrical medieval stone watchtower with crenellated parapet battlements, arrow slits, banner flag, and arched wooden base door",
    "category": "structure",
    "tier": 2,
    "scale": "town",
    "sizeCategory": "medium",
    "recommendedScale": 1.12,
    "cost": {
      "ink": 16,
      "coins": 24,
      "supplies": 6
    },
    "housingSlots": 2,
    "visitYield": {
      "ink": 1,
      "coins": 2,
      "supplies": 0
    },
    "workRoles": [
      "guard",
      "archer",
      "knight"
    ],
    "supportsRest": true,
    "concealsInside": true,
    "summary": "Solid stone watchtower anchoring perimeter town defenses."
  },
  {
    "id": "town-gatehouse",
    "name": "Stone Town Gatehouse",
    "group": "building",
    "subcategory": "Fortifications",
    "publicRelativePath": "assets/library/buildings/town-gatehouse.svg",
    "assetPath": "./assets/library/buildings/town-gatehouse.svg",
    "subject": "fortified medieval twin-tower stone town gatehouse with raised iron portcullis archway, crenellated battlements, and heraldic banners",
    "category": "structure",
    "tier": 2,
    "scale": "town",
    "sizeCategory": "large",
    "recommendedScale": 1.38,
    "cost": {
      "ink": 20,
      "coins": 32,
      "supplies": 8
    },
    "housingSlots": 2,
    "visitYield": {
      "ink": 1,
      "coins": 3,
      "supplies": 0
    },
    "workRoles": [
      "guard",
      "knight"
    ],
    "supportsRest": false,
    "concealsInside": false,
    "summary": "Imposing stone gateway welcoming travelers along the main road."
  },
  {
    "id": "stone-wall-segment",
    "name": "Stone Curtain Wall",
    "group": "building",
    "subcategory": "Fortifications",
    "publicRelativePath": "assets/library/buildings/stone-wall-segment.svg",
    "assetPath": "./assets/library/buildings/stone-wall-segment.svg",
    "subject": "straight horizontal section of medieval crenellated stone fortress curtain wall with merlons, arrow slits, and walkway parapet",
    "category": "structure",
    "tier": 1,
    "scale": "town",
    "sizeCategory": "medium",
    "recommendedScale": 1.15,
    "cost": {
      "ink": 8,
      "coins": 12,
      "supplies": 3
    },
    "housingSlots": 0,
    "supportsRest": false,
    "concealsInside": false,
    "summary": "Modular crenellated stone defensive wall segment."
  },
  {
    "id": "palisade-wall",
    "name": "Timber Palisade Wall",
    "group": "building",
    "subcategory": "Fortifications",
    "publicRelativePath": "assets/library/buildings/palisade-wall.svg",
    "assetPath": "./assets/library/buildings/palisade-wall.svg",
    "subject": "straight horizontal section of sharpened upright medieval wooden log palisade wall bound with crossbeams and reinforced posts",
    "category": "structure",
    "tier": 1,
    "scale": "town",
    "sizeCategory": "medium",
    "recommendedScale": 1.05,
    "cost": {
      "ink": 5,
      "coins": 7,
      "supplies": 2
    },
    "housingSlots": 0,
    "supportsRest": false,
    "concealsInside": false,
    "summary": "Quick wooden stockade wall enclosing early settlements."
  },
  {
    "id": "barracks",
    "name": "Garrison Barracks",
    "group": "building",
    "subcategory": "Fortifications",
    "publicRelativePath": "assets/library/buildings/barracks.svg",
    "assetPath": "./assets/library/buildings/barracks.svg",
    "subject": "sturdy two-story medieval stone-and-timber military garrison barracks hall with shield crests above the wide doorway, pitched roof, and banners",
    "category": "structure",
    "tier": 2,
    "scale": "town",
    "sizeCategory": "large",
    "recommendedScale": 1.28,
    "cost": {
      "ink": 18,
      "coins": 30,
      "supplies": 8
    },
    "housingSlots": 6,
    "visitYield": {
      "ink": 1,
      "coins": 2,
      "supplies": 0
    },
    "workRoles": [
      "guard",
      "knight",
      "archer"
    ],
    "supportsRest": true,
    "concealsInside": true,
    "summary": "Fortified quarters housing and training the town watch."
  },
  {
    "id": "armory-smithy",
    "name": "Stone Armory",
    "group": "building",
    "subcategory": "Fortifications",
    "publicRelativePath": "assets/library/buildings/armory-smithy.svg",
    "assetPath": "./assets/library/buildings/armory-smithy.svg",
    "subject": "fortified medieval stone armory storehouse with buttressed walls, crossed sword crest over ironbound double doors, and pitched slate roof",
    "category": "structure",
    "tier": 2,
    "scale": "town",
    "sizeCategory": "medium",
    "recommendedScale": 1.1,
    "cost": {
      "ink": 16,
      "coins": 28,
      "supplies": 6
    },
    "housingSlots": 0,
    "visitYield": {
      "ink": 1,
      "coins": 3,
      "supplies": 0
    },
    "workRoles": [
      "blacksmith",
      "knight",
      "guard"
    ],
    "supportsRest": false,
    "concealsInside": true,
    "summary": "Vaulted weapons store equipping knights and watchmen."
  },
  {
    "id": "archery-range",
    "name": "Archery Range",
    "group": "building",
    "subcategory": "Fortifications",
    "publicRelativePath": "assets/library/buildings/archery-range.svg",
    "assetPath": "./assets/library/buildings/archery-range.svg",
    "subject": "open medieval wooden archery shooting pavilion with shingled awning roof, straw archery targets on stands, and quiver rack",
    "category": "structure",
    "tier": 1,
    "scale": "town",
    "sizeCategory": "medium",
    "recommendedScale": 1.14,
    "cost": {
      "ink": 11,
      "coins": 18,
      "supplies": 4
    },
    "housingSlots": 0,
    "visitYield": {
      "ink": 1,
      "coins": 2,
      "supplies": 0
    },
    "workRoles": [
      "archer",
      "fletcher",
      "scout"
    ],
    "supportsRest": false,
    "concealsInside": false,
    "summary": "Training yard where town archers hone their marksmanship."
  },
  {
    "id": "stable-knight",
    "name": "Royal Stables",
    "group": "building",
    "subcategory": "Fortifications",
    "publicRelativePath": "assets/library/buildings/stable-knight.svg",
    "assetPath": "./assets/library/buildings/stable-knight.svg",
    "subject": "long medieval half-timbered horse stables with pitched shingled roof, hayloft dormer, arched stall doors, and low wooden paddock fence",
    "category": "structure",
    "tier": 1,
    "scale": "town",
    "sizeCategory": "large",
    "recommendedScale": 1.24,
    "cost": {
      "ink": 14,
      "coins": 22,
      "supplies": 6
    },
    "housingSlots": 1,
    "visitYield": {
      "ink": 1,
      "coins": 3,
      "supplies": 1
    },
    "workRoles": [
      "knight",
      "messenger",
      "farmer"
    ],
    "supportsRest": false,
    "concealsInside": true,
    "summary": "Timber stables sheltering warhorses and courier mounts."
  },
  {
    "id": "village-chapel",
    "name": "Stone Village Chapel",
    "group": "building",
    "subcategory": "Religion & Arcane",
    "publicRelativePath": "assets/library/buildings/village-chapel.svg",
    "assetPath": "./assets/library/buildings/village-chapel.svg",
    "subject": "peaceful small medieval stone village chapel with steep pitched roof, arched gothic lancet windows, rooftop bell cote steeple, and oak doorway",
    "category": "structure",
    "tier": 1,
    "scale": "town",
    "sizeCategory": "medium",
    "recommendedScale": 1.14,
    "cost": {
      "ink": 14,
      "coins": 20,
      "supplies": 4
    },
    "housingSlots": 1,
    "visitYield": {
      "ink": 3,
      "coins": 2,
      "supplies": 0
    },
    "workRoles": [
      "priest",
      "monk",
      "healer"
    ],
    "supportsRest": true,
    "concealsInside": true,
    "summary": "Quiet stone chapel inspiring townsfolk and generating ink."
  },
  {
    "id": "grand-cathedral",
    "name": "Grand Gothic Cathedral",
    "group": "building",
    "subcategory": "Religion & Arcane",
    "publicRelativePath": "assets/library/buildings/grand-cathedral.svg",
    "assetPath": "./assets/library/buildings/grand-cathedral.svg",
    "subject": "towering medieval gothic stone cathedral facade with twin pointed spires, intricate circular rose window, flying buttresses, and triple arched portals",
    "category": "structure",
    "tier": 4,
    "scale": "city",
    "sizeCategory": "grand",
    "recommendedScale": 1.85,
    "cost": {
      "ink": 48,
      "coins": 78,
      "supplies": 22
    },
    "housingSlots": 4,
    "visitYield": {
      "ink": 6,
      "coins": 5,
      "supplies": 0
    },
    "workRoles": [
      "priest",
      "monk",
      "scribe",
      "scholar"
    ],
    "supportsRest": true,
    "concealsInside": true,
    "summary": "Soaring gothic cathedral radiating renown across the realm."
  },
  {
    "id": "abbey-monastery",
    "name": "Cloistered Abbey",
    "group": "building",
    "subcategory": "Religion & Arcane",
    "publicRelativePath": "assets/library/buildings/abbey-monastery.svg",
    "assetPath": "./assets/library/buildings/abbey-monastery.svg",
    "subject": "serene medieval stone abbey monastery building with arched cloister arcade, tiled pitched roof, bell tower, and peaceful courtyard archway",
    "category": "structure",
    "tier": 2,
    "scale": "town",
    "sizeCategory": "large",
    "recommendedScale": 1.38,
    "cost": {
      "ink": 22,
      "coins": 34,
      "supplies": 8
    },
    "housingSlots": 4,
    "visitYield": {
      "ink": 4,
      "coins": 2,
      "supplies": 2
    },
    "workRoles": [
      "monk",
      "scribe",
      "herbalist"
    ],
    "supportsRest": true,
    "concealsInside": true,
    "summary": "Monastic sanctuary illuminating manuscripts and tending herbs."
  },
  {
    "id": "wizard-tower",
    "name": "Arcane Wizard Tower",
    "group": "building",
    "subcategory": "Religion & Arcane",
    "publicRelativePath": "assets/library/buildings/wizard-tower.svg",
    "assetPath": "./assets/library/buildings/wizard-tower.svg",
    "subject": "tall whimsical crooked medieval stone wizard tower with steep pointed conical roof, overhanging wooden observatory balcony, crescent finial, and arched door",
    "category": "structure",
    "tier": 3,
    "scale": "town",
    "sizeCategory": "large",
    "recommendedScale": 1.32,
    "cost": {
      "ink": 26,
      "coins": 40,
      "supplies": 8
    },
    "housingSlots": 2,
    "visitYield": {
      "ink": 6,
      "coins": 3,
      "supplies": 0
    },
    "workRoles": [
      "wizard",
      "alchemist",
      "scholar"
    ],
    "supportsRest": true,
    "concealsInside": true,
    "summary": "Spired arcane observatory generating abundant cartographer's ink."
  },
  {
    "id": "alchemist-lab",
    "name": "Alchemist Apothecary",
    "group": "building",
    "subcategory": "Religion & Arcane",
    "publicRelativePath": "assets/library/buildings/alchemist-lab.svg",
    "assetPath": "./assets/library/buildings/alchemist-lab.svg",
    "subject": "quirky medieval timber-and-stone alchemist apothecary shop with curved smoking flue chimney, hanging flask signboard, herb bundles, and arched door",
    "category": "structure",
    "tier": 1,
    "scale": "town",
    "sizeCategory": "medium",
    "recommendedScale": 1.06,
    "cost": {
      "ink": 16,
      "coins": 26,
      "supplies": 5
    },
    "housingSlots": 1,
    "visitYield": {
      "ink": 4,
      "coins": 3,
      "supplies": 0
    },
    "workRoles": [
      "alchemist",
      "herbalist",
      "healer"
    ],
    "supportsRest": true,
    "concealsInside": true,
    "summary": "Pungent apothecary distilling ink pigments and tonic elixirs."
  },
  {
    "id": "scribe-library",
    "name": "Great Scriptorium",
    "group": "building",
    "subcategory": "Religion & Arcane",
    "publicRelativePath": "assets/library/buildings/scribe-library.svg",
    "assetPath": "./assets/library/buildings/scribe-library.svg",
    "subject": "dignified medieval cut-stone library scriptorium hall with tall arched reading windows, carved gable owl crest, chimney, and double oak doors",
    "category": "structure",
    "tier": 2,
    "scale": "city",
    "sizeCategory": "large",
    "recommendedScale": 1.3,
    "cost": {
      "ink": 20,
      "coins": 32,
      "supplies": 6
    },
    "housingSlots": 2,
    "visitYield": {
      "ink": 5,
      "coins": 2,
      "supplies": 0
    },
    "workRoles": [
      "scribe",
      "scholar",
      "monk"
    ],
    "supportsRest": true,
    "concealsInside": true,
    "summary": "Illuminated archive of atlases, chronicles, and fine ink."
  },
  {
    "id": "university-college",
    "name": "Royal University",
    "group": "building",
    "subcategory": "Religion & Arcane",
    "publicRelativePath": "assets/library/buildings/university-college.svg",
    "assetPath": "./assets/library/buildings/university-college.svg",
    "subject": "grand medieval stone college university hall with central domed astronomical observatory tower, arched quad windows, and monumental entrance",
    "category": "structure",
    "tier": 3,
    "scale": "city",
    "sizeCategory": "grand",
    "recommendedScale": 1.62,
    "cost": {
      "ink": 38,
      "coins": 64,
      "supplies": 14
    },
    "housingSlots": 5,
    "visitYield": {
      "ink": 7,
      "coins": 4,
      "supplies": 0
    },
    "workRoles": [
      "scholar",
      "scribe",
      "alchemist",
      "clockmaker"
    ],
    "supportsRest": true,
    "concealsInside": true,
    "summary": "Seat of learning training master cartographers and thinkers."
  },
  {
    "id": "herbalist-greenhouse",
    "name": "Botanical Conservatory",
    "group": "building",
    "subcategory": "Religion & Arcane",
    "publicRelativePath": "assets/library/buildings/herbalist-greenhouse.svg",
    "assetPath": "./assets/library/buildings/herbalist-greenhouse.svg",
    "subject": "arched medieval timber-and-leaded-glass botanical conservatory greenhouse filled with potted herbs, stone foundation, and wooden garden door",
    "category": "structure",
    "tier": 1,
    "scale": "town",
    "sizeCategory": "medium",
    "recommendedScale": 1.08,
    "cost": {
      "ink": 14,
      "coins": 22,
      "supplies": 4
    },
    "housingSlots": 0,
    "visitYield": {
      "ink": 2,
      "coins": 2,
      "supplies": 3
    },
    "workRoles": [
      "herbalist",
      "gardener",
      "healer"
    ],
    "supportsRest": false,
    "concealsInside": true,
    "summary": "Sun-warmed glass conservatory cultivating rare healing flora."
  },
  {
    "id": "harbor-dockhouse",
    "name": "Harbor Dockhouse",
    "group": "building",
    "subcategory": "Harbor & Civic",
    "publicRelativePath": "assets/library/buildings/harbor-dockhouse.svg",
    "assetPath": "./assets/library/buildings/harbor-dockhouse.svg",
    "subject": "medieval timber waterfront harbormaster dockhouse built on stout pilings with pitched shingle roof, loading crane beam, coiled ropes, and doorway",
    "category": "structure",
    "tier": 1,
    "scale": "town",
    "sizeCategory": "large",
    "recommendedScale": 1.24,
    "cost": {
      "ink": 16,
      "coins": 26,
      "supplies": 6
    },
    "housingSlots": 1,
    "visitYield": {
      "ink": 1,
      "coins": 5,
      "supplies": 2
    },
    "workRoles": [
      "sailor",
      "fisherman",
      "merchant"
    ],
    "supportsRest": false,
    "concealsInside": true,
    "summary": "Coastal port office coordinating trade ships and fishing boats."
  },
  {
    "id": "lighthouse",
    "name": "Coastal Lighthouse",
    "group": "building",
    "subcategory": "Harbor & Civic",
    "publicRelativePath": "assets/library/buildings/lighthouse.svg",
    "assetPath": "./assets/library/buildings/lighthouse.svg",
    "subject": "tall tapered medieval stone coastal lighthouse tower with galleried glass lantern dome at top, rocky base plinth, and arched heavy wooden door",
    "category": "structure",
    "tier": 2,
    "scale": "town",
    "sizeCategory": "large",
    "recommendedScale": 1.28,
    "cost": {
      "ink": 20,
      "coins": 32,
      "supplies": 8
    },
    "housingSlots": 1,
    "visitYield": {
      "ink": 3,
      "coins": 3,
      "supplies": 0
    },
    "workRoles": [
      "sailor",
      "guard",
      "scout"
    ],
    "supportsRest": true,
    "concealsInside": true,
    "summary": "Guiding beacon tower illuminating treacherous sea lanes."
  },
  {
    "id": "shipyard-drydock",
    "name": "Timber Shipyard",
    "group": "building",
    "subcategory": "Harbor & Civic",
    "publicRelativePath": "assets/library/buildings/shipyard-drydock.svg",
    "assetPath": "./assets/library/buildings/shipyard-drydock.svg",
    "subject": "large open-gabled medieval wooden shipyard boathouse shelter with heavy timber ribs of a sailing ship hull under construction inside",
    "category": "structure",
    "tier": 2,
    "scale": "town",
    "sizeCategory": "large",
    "recommendedScale": 1.38,
    "cost": {
      "ink": 22,
      "coins": 36,
      "supplies": 10
    },
    "housingSlots": 0,
    "visitYield": {
      "ink": 1,
      "coins": 5,
      "supplies": 2
    },
    "workRoles": [
      "carpenter",
      "sailor"
    ],
    "supportsRest": false,
    "concealsInside": false,
    "summary": "Slipway shed crafting cogs, caravels, and royal galleons."
  },
  {
    "id": "hospital-infirmary",
    "name": "Healer's Infirmary",
    "group": "building",
    "subcategory": "Harbor & Civic",
    "publicRelativePath": "assets/library/buildings/hospital-infirmary.svg",
    "assetPath": "./assets/library/buildings/hospital-infirmary.svg",
    "subject": "peaceful medieval stone healer infirmary hall with pitched tiled roof, lantern above arched doorway, herb boxes, and serene courtyard porch",
    "category": "structure",
    "tier": 2,
    "scale": "town",
    "sizeCategory": "large",
    "recommendedScale": 1.22,
    "cost": {
      "ink": 18,
      "coins": 28,
      "supplies": 6
    },
    "housingSlots": 3,
    "visitYield": {
      "ink": 2,
      "coins": 2,
      "supplies": 2
    },
    "workRoles": [
      "healer",
      "herbalist",
      "monk"
    ],
    "supportsRest": true,
    "concealsInside": true,
    "summary": "Compassionate infirmary tending the sick and sheltering travelers."
  },
  {
    "id": "nordic-mead-hall",
    "name": "Northern Mead Hall",
    "group": "building",
    "subcategory": "Royal & Keeps",
    "publicRelativePath": "assets/library/buildings/nordic-mead-hall.svg",
    "assetPath": "./assets/library/buildings/nordic-mead-hall.svg",
    "subject": "grand northern medieval timber mead hall longhouse with steeply pitched wooden shingle roof, carved dragon-head gable finials, shields, and heavy carved portal",
    "category": "structure",
    "tier": 2,
    "scale": "town",
    "sizeCategory": "large",
    "recommendedScale": 1.38,
    "cost": {
      "ink": 20,
      "coins": 32,
      "supplies": 10
    },
    "housingSlots": 5,
    "visitYield": {
      "ink": 2,
      "coins": 4,
      "supplies": 2
    },
    "workRoles": [
      "ruler",
      "tavernkeeper",
      "bard",
      "knight"
    ],
    "supportsRest": true,
    "concealsInside": true,
    "summary": "Carved timber feasting hall of the northern clans."
  },
  {
    "id": "butcher-shop",
    "name": "Village Butcher",
    "group": "building",
    "subcategory": "Food & Farms",
    "publicRelativePath": "assets/library/buildings/butcher-shop.svg",
    "assetPath": "./assets/library/buildings/butcher-shop.svg",
    "subject": "medieval half-timbered butcher shop exterior with steep shingled roof, hanging cleaver signboard, wooden counter window, and plank doorway",
    "category": "structure",
    "tier": 1,
    "scale": "town",
    "sizeCategory": "medium",
    "recommendedScale": 0.98,
    "cost": {
      "ink": 11,
      "coins": 17,
      "supplies": 3
    },
    "housingSlots": 1,
    "visitYield": {
      "ink": 0,
      "coins": 3,
      "supplies": 4
    },
    "workRoles": [
      "butcher",
      "farmer"
    ],
    "supportsRest": false,
    "concealsInside": true,
    "summary": "Provisioner shop preparing smoked meats and pies."
  },
  {
    "id": "cheese-creamery",
    "name": "Village Creamery",
    "group": "building",
    "subcategory": "Food & Farms",
    "publicRelativePath": "assets/library/buildings/cheese-creamery.svg",
    "assetPath": "./assets/library/buildings/cheese-creamery.svg",
    "subject": "sturdy low medieval stone village creamery and cheese house with steep tiled roof, louvered cool-cellar vents, milk pails, and heavy oak door",
    "category": "structure",
    "tier": 1,
    "scale": "town",
    "sizeCategory": "medium",
    "recommendedScale": 0.96,
    "cost": {
      "ink": 11,
      "coins": 16,
      "supplies": 3
    },
    "housingSlots": 1,
    "visitYield": {
      "ink": 0,
      "coins": 3,
      "supplies": 4
    },
    "workRoles": [
      "farmer",
      "milkmaid"
    ],
    "supportsRest": false,
    "concealsInside": true,
    "summary": "Cool stone dairy aging wheels of rich farmstead cheese."
  },
  {
    "id": "clock-tower-grand",
    "name": "Astronomical Clock Tower",
    "group": "building",
    "subcategory": "Harbor & Civic",
    "publicRelativePath": "assets/library/buildings/clock-tower-grand.svg",
    "assetPath": "./assets/library/buildings/clock-tower-grand.svg",
    "subject": "ornate tall medieval stone city clock tower with large gilded astronomical dial face, pointed gothic turret spire, and arched base passage",
    "category": "structure",
    "tier": 3,
    "scale": "city",
    "sizeCategory": "large",
    "recommendedScale": 1.35,
    "cost": {
      "ink": 26,
      "coins": 44,
      "supplies": 10
    },
    "housingSlots": 0,
    "visitYield": {
      "ink": 4,
      "coins": 4,
      "supplies": 0
    },
    "workRoles": [
      "clockmaker",
      "scholar"
    ],
    "supportsRest": false,
    "concealsInside": true,
    "summary": "Monumental guild clock tower marking a grand capital."
  },
  {
    "id": "fortress-bastion",
    "name": "Fortress Bastion Tower",
    "group": "building",
    "subcategory": "Fortifications",
    "publicRelativePath": "assets/library/buildings/fortress-bastion.svg",
    "assetPath": "./assets/library/buildings/fortress-bastion.svg",
    "subject": "heavy squat angled medieval stone corner fortress bastion tower with thick battered walls, crenellated parapet, cannon embrasures, and flag",
    "category": "structure",
    "tier": 3,
    "scale": "city",
    "sizeCategory": "large",
    "recommendedScale": 1.28,
    "cost": {
      "ink": 22,
      "coins": 36,
      "supplies": 10
    },
    "housingSlots": 3,
    "visitYield": {
      "ink": 1,
      "coins": 2,
      "supplies": 0
    },
    "workRoles": [
      "guard",
      "knight",
      "archer"
    ],
    "supportsRest": true,
    "concealsInside": true,
    "summary": "Formidable stone bastion anchoring high-tier city walls."
  },
  {
    "id": "posthouse-courier",
    "name": "Royal Posthouse",
    "group": "building",
    "subcategory": "Civic & Guilds",
    "publicRelativePath": "assets/library/buildings/posthouse-courier.svg",
    "assetPath": "./assets/library/buildings/posthouse-courier.svg",
    "subject": "medieval timber royal posthouse with broad arched delivery door, small clock gable, courier horn sign, and waiting riding horse",
    "category": "structure",
    "tier": 1,
    "scale": "town",
    "sizeCategory": "medium",
    "recommendedScale": 1.05,
    "cost": {
      "ink": 13,
      "coins": 20,
      "supplies": 4
    },
    "housingSlots": 2,
    "visitYield": {
      "ink": 1,
      "coins": 3,
      "supplies": 0
    },
    "workRoles": [
      "messenger",
      "courier",
      "scribe"
    ],
    "supportsRest": true,
    "concealsInside": true,
    "summary": "Organized dispatch station for letters and royal messengers."
  },
  {
    "id": "npc-king",
    "name": "King Aldric",
    "group": "npc",
    "subcategory": "Royalty",
    "publicRelativePath": "assets/library/npcs/npc-king.svg",
    "assetPath": "./assets/library/npcs/npc-king.svg",
    "subject": "noble medieval king wearing an ornate crown, fur-trimmed royal cloak, tunic, and boots holding a royal scepter",
    "npcRole": "king",
    "cost": {
      "ink": 0,
      "coins": 0,
      "supplies": 0
    },
    "housingCost": 1,
    "foodUpkeep": 1,
    "canWork": true,
    "grantsWorkYield": true,
    "isRuler": true,
    "recommendedScale": 0.72,
    "defaultRoutine": "Inspect the Royal Keep, greet citizens in the town square, visit the market, and return to the throne hall.",
    "summary": "Sovereign monarch guiding the realm."
  },
  {
    "id": "npc-queen",
    "name": "Queen Isolde",
    "group": "npc",
    "subcategory": "Royalty",
    "publicRelativePath": "assets/library/npcs/npc-queen.svg",
    "assetPath": "./assets/library/npcs/npc-queen.svg",
    "subject": "regal medieval queen wearing a delicate crown, flowing embroidered gown, royal mantle, and slippers holding a sealed charter scroll",
    "npcRole": "queen",
    "cost": {
      "ink": 0,
      "coins": 0,
      "supplies": 0
    },
    "housingCost": 1,
    "foodUpkeep": 1,
    "canWork": true,
    "grantsWorkYield": true,
    "isRuler": true,
    "recommendedScale": 0.72,
    "defaultRoutine": "Review decrees at the Royal Keep, stroll through the gardens, converse with guild leaders, and rest at court.",
    "summary": "Wise queen overseeing charters and diplomacy."
  },
  {
    "id": "npc-noble-lord",
    "name": "Lord Alistair",
    "group": "npc",
    "subcategory": "Royalty",
    "publicRelativePath": "assets/library/npcs/npc-noble-lord.svg",
    "assetPath": "./assets/library/npcs/npc-noble-lord.svg",
    "subject": "wealthy medieval nobleman in velvet doublet, fur-collared cloak, feathered hat, and leather boots holding a carved walking cane",
    "npcRole": "noble",
    "cost": {
      "ink": 9,
      "coins": 18,
      "supplies": 0
    },
    "housingCost": 1,
    "foodUpkeep": 1,
    "canWork": true,
    "grantsWorkYield": true,
    "recommendedScale": 0.72,
    "defaultRoutine": "Inspect the guildhall, dine at the coaching inn, stroll past the townhouses, and rest at the manor.",
    "summary": "Affluent burgess funding grand town enterprises."
  },
  {
    "id": "npc-steward",
    "name": "Steward Edmund",
    "group": "npc",
    "subcategory": "Royalty",
    "publicRelativePath": "assets/library/npcs/npc-steward.svg",
    "assetPath": "./assets/library/npcs/npc-steward.svg",
    "subject": "dignified medieval royal steward in long robe and cap with leather boots holding an open ledger book and ring of iron keys",
    "npcRole": "steward",
    "cost": {
      "ink": 8,
      "coins": 15,
      "supplies": 0
    },
    "housingCost": 1,
    "foodUpkeep": 1,
    "canWork": true,
    "grantsWorkYield": true,
    "recommendedScale": 0.72,
    "defaultRoutine": "Audit accounts at the town hall, count stores at the granary, inspect the market, and report to the keep.",
    "summary": "Meticulous administrator keeping the treasury balanced."
  },
  {
    "id": "npc-blacksmith",
    "name": "Blacksmith Torin",
    "group": "npc",
    "subcategory": "Artisans",
    "publicRelativePath": "assets/library/npcs/npc-blacksmith.svg",
    "assetPath": "./assets/library/npcs/npc-blacksmith.svg",
    "subject": "sturdy bearded medieval blacksmith wearing a heavy leather apron, rolled sleeves, trousers, and heavy boots holding an iron forging hammer",
    "npcRole": "blacksmith",
    "cost": {
      "ink": 8,
      "coins": 15,
      "supplies": 0
    },
    "housingCost": 1,
    "foodUpkeep": 1,
    "canWork": true,
    "grantsWorkYield": true,
    "recommendedScale": 0.72,
    "defaultRoutine": "Hammer glowing iron at the blacksmith forge, haul ore from the mine, drink ale at the tavern, and rest.",
    "summary": "Master smith forging tools and blades."
  },
  {
    "id": "npc-baker",
    "name": "Baker Maren",
    "group": "npc",
    "subcategory": "Artisans",
    "publicRelativePath": "assets/library/npcs/npc-baker.svg",
    "assetPath": "./assets/library/npcs/npc-baker.svg",
    "subject": "cheerful medieval village baker wearing a flour-dusted apron, kerchief, skirt, and wooden clogs holding a warm crusty loaf of bread",
    "npcRole": "baker",
    "cost": {
      "ink": 7,
      "coins": 13,
      "supplies": 0
    },
    "housingCost": 1,
    "foodUpkeep": 1,
    "canWork": true,
    "grantsWorkYield": true,
    "recommendedScale": 0.72,
    "defaultRoutine": "Bake fresh loaves at the bakery, deliver bread to the market stall, chat by the well, and return home.",
    "summary": "Friendly baker keeping every pantry warm."
  },
  {
    "id": "npc-carpenter",
    "name": "Carpenter Hal",
    "group": "npc",
    "subcategory": "Artisans",
    "publicRelativePath": "assets/library/npcs/npc-carpenter.svg",
    "assetPath": "./assets/library/npcs/npc-carpenter.svg",
    "subject": "capable medieval carpenter wearing a work tunic, tool belt, trousers, and boots holding a hand saw and wooden plank",
    "npcRole": "carpenter",
    "cost": {
      "ink": 8,
      "coins": 14,
      "supplies": 0
    },
    "housingCost": 1,
    "foodUpkeep": 1,
    "canWork": true,
    "grantsWorkYield": true,
    "recommendedScale": 0.72,
    "defaultRoutine": "Plane beams at the carpenter workshop, fetch logs at the sawmill, repair cottages, and rest at the tavern.",
    "summary": "Master joiner raising timber frames across town."
  },
  {
    "id": "npc-stonemason",
    "name": "Mason Garth",
    "group": "npc",
    "subcategory": "Artisans",
    "publicRelativePath": "assets/library/npcs/npc-stonemason.svg",
    "assetPath": "./assets/library/npcs/npc-stonemason.svg",
    "subject": "broad-shouldered medieval stonemason wearing dusty work apron, tunic, and sturdy boots holding a wooden mallet and stone chisel",
    "npcRole": "stonemason",
    "cost": {
      "ink": 8,
      "coins": 15,
      "supplies": 0
    },
    "housingCost": 1,
    "foodUpkeep": 1,
    "canWork": true,
    "grantsWorkYield": true,
    "recommendedScale": 0.72,
    "defaultRoutine": "Dress ashlar blocks at the stonemason yard, inspect the stone walls, visit the quarry, and rest.",
    "summary": "Stonecutter carving arches, wells, and castle walls."
  },
  {
    "id": "npc-tailor",
    "name": "Tailor Clara",
    "group": "npc",
    "subcategory": "Artisans",
    "publicRelativePath": "assets/library/npcs/npc-tailor.svg",
    "assetPath": "./assets/library/npcs/npc-tailor.svg",
    "subject": "neat medieval village tailor wearing an embroidered apron, dress, and laced shoes carrying a bolt of woven cloth and iron shears",
    "npcRole": "tailor",
    "cost": {
      "ink": 7,
      "coins": 14,
      "supplies": 0
    },
    "housingCost": 1,
    "foodUpkeep": 1,
    "canWork": true,
    "grantsWorkYield": true,
    "recommendedScale": 0.72,
    "defaultRoutine": "Stitch tunics at the tailor shop, display wares at the silk stall, chat in the square, and return home.",
    "summary": "Nimble seamstress weaving fine garments and banners."
  },
  {
    "id": "npc-potter",
    "name": "Potter Owen",
    "group": "npc",
    "subcategory": "Artisans",
    "publicRelativePath": "assets/library/npcs/npc-potter.svg",
    "assetPath": "./assets/library/npcs/npc-potter.svg",
    "subject": "friendly medieval potter wearing a clay-smudged smock, breeches, and leather shoes carrying a tall two-handled clay amphora jug",
    "npcRole": "potter",
    "cost": {
      "ink": 7,
      "coins": 13,
      "supplies": 0
    },
    "housingCost": 1,
    "foodUpkeep": 1,
    "canWork": true,
    "grantsWorkYield": true,
    "recommendedScale": 0.72,
    "defaultRoutine": "Shape clay jars at the pottery kiln, deliver vessels to the market, fetch water at the well, and rest.",
    "summary": "Artisan shaping sturdy pottery and ink bottles."
  },
  {
    "id": "npc-alchemist",
    "name": "Alchemist Vesper",
    "group": "npc",
    "subcategory": "Artisans",
    "publicRelativePath": "assets/library/npcs/npc-alchemist.svg",
    "assetPath": "./assets/library/npcs/npc-alchemist.svg",
    "subject": "eccentric medieval alchemist wearing a long hooded coat with pouch belt and buckled boots holding a round glass alembic potion flask",
    "npcRole": "alchemist",
    "cost": {
      "ink": 10,
      "coins": 18,
      "supplies": 0
    },
    "housingCost": 1,
    "foodUpkeep": 1,
    "canWork": true,
    "grantsWorkYield": true,
    "recommendedScale": 0.72,
    "defaultRoutine": "Distill tinctures at the alchemist lab, gather herbs at the conservatory, trade ink at the library, and rest.",
    "summary": "Curious brewer of rare inks and elixirs."
  },
  {
    "id": "npc-herbalist",
    "name": "Herbalist Wren",
    "group": "npc",
    "subcategory": "Artisans",
    "publicRelativePath": "assets/library/npcs/npc-herbalist.svg",
    "assetPath": "./assets/library/npcs/npc-herbalist.svg",
    "subject": "gentle medieval herbalist wearing a hooded green cloak, woven apron, and laced boots carrying a wicker basket overflowing with herbs",
    "npcRole": "herbalist",
    "cost": {
      "ink": 8,
      "coins": 14,
      "supplies": 0
    },
    "housingCost": 1,
    "foodUpkeep": 1,
    "canWork": true,
    "grantsWorkYield": true,
    "recommendedScale": 0.72,
    "defaultRoutine": "Tend roots at the botanical conservatory, deliver remedies to the infirmary, forage in the grove, and rest.",
    "summary": "Botanist gathering woodland herbs and balms."
  },
  {
    "id": "npc-brewer",
    "name": "Brewer Barnaby",
    "group": "npc",
    "subcategory": "Artisans",
    "publicRelativePath": "assets/library/npcs/npc-brewer.svg",
    "assetPath": "./assets/library/npcs/npc-brewer.svg",
    "subject": "jolly stout medieval brewer wearing a thick leather apron, tucked tunic, and boots carrying a wooden oak ale keg under one arm",
    "npcRole": "brewer",
    "cost": {
      "ink": 8,
      "coins": 15,
      "supplies": 0
    },
    "housingCost": 1,
    "foodUpkeep": 1,
    "canWork": true,
    "grantsWorkYield": true,
    "recommendedScale": 0.72,
    "defaultRoutine": "Mash hops at the brewery, roll kegs to the tavern, inspect the orchard, and rest by the hearth.",
    "summary": "Cheerful brewmaster crafting spiced town ales."
  },
  {
    "id": "npc-farmer",
    "name": "Farmer Rowan",
    "group": "npc",
    "subcategory": "Laborers",
    "publicRelativePath": "assets/library/npcs/npc-farmer.svg",
    "assetPath": "./assets/library/npcs/npc-farmer.svg",
    "subject": "hardworking medieval village farmer wearing a wide straw hat, belted linen tunic, trousers, and mud boots holding a wooden pitchfork",
    "npcRole": "farmer",
    "cost": {
      "ink": 6,
      "coins": 12,
      "supplies": 0
    },
    "housingCost": 1,
    "foodUpkeep": 1,
    "canWork": true,
    "grantsWorkYield": true,
    "recommendedScale": 0.72,
    "defaultRoutine": "Harvest grain at the wheat farm, haul sacks to the granary, pause at the well, and return to the cottage.",
    "summary": "Steadfast tiller feeding the growing town."
  },
  {
    "id": "npc-shepherd",
    "name": "Shepherd Nora",
    "group": "npc",
    "subcategory": "Laborers",
    "publicRelativePath": "assets/library/npcs/npc-shepherd.svg",
    "assetPath": "./assets/library/npcs/npc-shepherd.svg",
    "subject": "calm medieval hillside shepherd in woolen shawl, hooded cape, skirt, and sturdy walking boots holding a tall curved wooden shepherd crook",
    "npcRole": "shepherd",
    "cost": {
      "ink": 6,
      "coins": 12,
      "supplies": 0
    },
    "housingCost": 1,
    "foodUpkeep": 1,
    "canWork": true,
    "grantsWorkYield": true,
    "recommendedScale": 0.72,
    "defaultRoutine": "Watch flocks by the shepherd croft, deliver wool to the tailor, graze near the hills, and rest.",
    "summary": "Pastoral herder tending wool flocks on the hills."
  },
  {
    "id": "npc-woodcutter",
    "name": "Lumberjack Orson",
    "group": "npc",
    "subcategory": "Laborers",
    "publicRelativePath": "assets/library/npcs/npc-woodcutter.svg",
    "assetPath": "./assets/library/npcs/npc-woodcutter.svg",
    "subject": "bearded medieval woodcutter wearing a belted wool tunic, heavy trousers, and laced boots resting a long-handled felling axe over one shoulder",
    "npcRole": "woodcutter",
    "cost": {
      "ink": 7,
      "coins": 13,
      "supplies": 0
    },
    "housingCost": 1,
    "foodUpkeep": 1,
    "canWork": true,
    "grantsWorkYield": true,
    "recommendedScale": 0.72,
    "defaultRoutine": "Fell timber near the woodland cabin, haul logs to the sawmill, warm up at the tavern, and rest.",
    "summary": "Stout woodsman supplying timber for every roof."
  },
  {
    "id": "npc-miner",
    "name": "Miner Dain",
    "group": "npc",
    "subcategory": "Laborers",
    "publicRelativePath": "assets/library/npcs/npc-miner.svg",
    "assetPath": "./assets/library/npcs/npc-miner.svg",
    "subject": "stout medieval miner wearing a leather cap, rugged vest, heavy boots holding a curved iron pickaxe and hanging oil lantern",
    "npcRole": "miner",
    "cost": {
      "ink": 8,
      "coins": 14,
      "supplies": 0
    },
    "housingCost": 1,
    "foodUpkeep": 1,
    "canWork": true,
    "grantsWorkYield": true,
    "recommendedScale": 0.72,
    "defaultRoutine": "Dig ore at the mountain mine, haul iron to the foundry, grab supper at the tavern, and rest.",
    "summary": "Hardy miner delving deep for iron and silver."
  },
  {
    "id": "npc-fisherman",
    "name": "Fisherman Pike",
    "group": "npc",
    "subcategory": "Laborers",
    "publicRelativePath": "assets/library/npcs/npc-fisherman.svg",
    "assetPath": "./assets/library/npcs/npc-fisherman.svg",
    "subject": "weathered medieval coastal fisherman wearing a knit cap, patched wool sweater, rolled trousers, and boots holding a bamboo fishing rod and wicker creel",
    "npcRole": "fisherman",
    "cost": {
      "ink": 7,
      "coins": 12,
      "supplies": 0
    },
    "housingCost": 1,
    "foodUpkeep": 1,
    "canWork": true,
    "grantsWorkYield": true,
    "recommendedScale": 0.72,
    "defaultRoutine": "Cast lines from the wooden pier, sort catch at the fisherman hut, sell fish at the market, and rest.",
    "summary": "Patient angler bringing fresh catch to port."
  },
  {
    "id": "npc-miller",
    "name": "Miller Tobias",
    "group": "npc",
    "subcategory": "Laborers",
    "publicRelativePath": "assets/library/npcs/npc-miller.svg",
    "assetPath": "./assets/library/npcs/npc-miller.svg",
    "subject": "hearty medieval windmill miller wearing a dusted apron, cap, and sturdy boots hoisting a tied burlap sack of milled flour over his shoulder",
    "npcRole": "miller",
    "cost": {
      "ink": 7,
      "coins": 13,
      "supplies": 0
    },
    "housingCost": 1,
    "foodUpkeep": 1,
    "canWork": true,
    "grantsWorkYield": true,
    "recommendedScale": 0.72,
    "defaultRoutine": "Grind grain at the windmill, carry flour sacks to the bakery, check the watermill, and rest.",
    "summary": "Busy miller keeping the millstones turning."
  },
  {
    "id": "npc-tavernkeeper",
    "name": "Innkeeper Bram",
    "group": "npc",
    "subcategory": "Merchants",
    "publicRelativePath": "assets/library/npcs/npc-tavernkeeper.svg",
    "assetPath": "./assets/library/npcs/npc-tavernkeeper.svg",
    "subject": "jovial medieval tavern innkeeper wearing a waist apron, rolled-sleeve shirt, breeches, and leather shoes wiping a wooden ale tankard",
    "npcRole": "tavernkeeper",
    "cost": {
      "ink": 8,
      "coins": 14,
      "supplies": 0
    },
    "housingCost": 1,
    "foodUpkeep": 1,
    "canWork": true,
    "grantsWorkYield": true,
    "recommendedScale": 0.72,
    "defaultRoutine": "Sweep the tavern porch, fetch water at the well, pour ale inside the tavern, and rest by the hearth.",
    "summary": "Welcoming host of the town's favorite inn."
  },
  {
    "id": "npc-merchant",
    "name": "Merchant Hugo",
    "group": "npc",
    "subcategory": "Merchants",
    "publicRelativePath": "assets/library/npcs/npc-merchant.svg",
    "assetPath": "./assets/library/npcs/npc-merchant.svg",
    "subject": "prosperous medieval traveling merchant in hooded cloak, feathered cap, pouch belt, and riding boots carrying a heavy pack and brass coin scales",
    "npcRole": "merchant",
    "cost": {
      "ink": 8,
      "coins": 16,
      "supplies": 0
    },
    "housingCost": 1,
    "foodUpkeep": 1,
    "canWork": true,
    "grantsWorkYield": true,
    "recommendedScale": 0.72,
    "defaultRoutine": "Open the market stall, inspect crates at the warehouse, trade coins at the treasury, and lodge at the inn.",
    "summary": "Shrewd trader linking markets and distant ports."
  },
  {
    "id": "npc-scribe",
    "name": "Scribe Benedict",
    "group": "npc",
    "subcategory": "Merchants",
    "publicRelativePath": "assets/library/npcs/npc-scribe.svg",
    "assetPath": "./assets/library/npcs/npc-scribe.svg",
    "subject": "thoughtful medieval town scribe wearing a pleated scholar robe and flat cap with slippers holding a long feather quill and rolled parchment",
    "npcRole": "scribe",
    "cost": {
      "ink": 8,
      "coins": 15,
      "supplies": 0
    },
    "housingCost": 1,
    "foodUpkeep": 1,
    "canWork": true,
    "grantsWorkYield": true,
    "recommendedScale": 0.72,
    "defaultRoutine": "Transcribe atlases at the scriptorium, record taxes at the town hall, buy ink at the apothecary, and rest.",
    "summary": "Chronicler recording every landmark and charter."
  },
  {
    "id": "npc-healer",
    "name": "Healer Beatrice",
    "group": "npc",
    "subcategory": "Merchants",
    "publicRelativePath": "assets/library/npcs/npc-healer.svg",
    "assetPath": "./assets/library/npcs/npc-healer.svg",
    "subject": "compassionate medieval village healer in white wimple veil, modest cloak, and soft leather shoes carrying a strapped medicine satchel and lantern",
    "npcRole": "healer",
    "cost": {
      "ink": 8,
      "coins": 15,
      "supplies": 0
    },
    "housingCost": 1,
    "foodUpkeep": 1,
    "canWork": true,
    "grantsWorkYield": true,
    "recommendedScale": 0.72,
    "defaultRoutine": "Tend patients at the infirmary, fetch herbs from the herbalist, visit the bathhouse, and rest at the chapel.",
    "summary": "Kind physician keeping the settlement healthy."
  },
  {
    "id": "npc-villager-woman",
    "name": "Villager Agnes",
    "group": "npc",
    "subcategory": "Townsfolk",
    "publicRelativePath": "assets/library/npcs/npc-villager-woman.svg",
    "assetPath": "./assets/library/npcs/npc-villager-woman.svg",
    "subject": "everyday medieval village woman in laced bodice, long aproned skirt, headscarf, and leather shoes carrying a woven market basket",
    "npcRole": "villager",
    "cost": {
      "ink": 5,
      "coins": 10,
      "supplies": 0
    },
    "housingCost": 1,
    "foodUpkeep": 1,
    "canWork": true,
    "grantsWorkYield": true,
    "recommendedScale": 0.72,
    "defaultRoutine": "Shop at the produce stall, draw water from the well, chat outside the bakery, and return to the cottage.",
    "summary": "Warm-hearted townswoman bringing daily life to the lanes."
  },
  {
    "id": "npc-villager-man",
    "name": "Villager Thomas",
    "group": "npc",
    "subcategory": "Townsfolk",
    "publicRelativePath": "assets/library/npcs/npc-villager-man.svg",
    "assetPath": "./assets/library/npcs/npc-villager-man.svg",
    "subject": "everyday medieval village man wearing a wool hood, belted tunic, breeches, and leather boots leaning on a simple wooden walking stick",
    "npcRole": "villager",
    "cost": {
      "ink": 5,
      "coins": 10,
      "supplies": 0
    },
    "housingCost": 1,
    "foodUpkeep": 1,
    "canWork": true,
    "grantsWorkYield": true,
    "recommendedScale": 0.72,
    "defaultRoutine": "Stroll along the cobblestone lane, visit the market square, warm up at the tavern, and head home.",
    "summary": "Friendly citizen wandering the bustling village."
  },
  {
    "id": "npc-guard",
    "name": "Guard Garrick",
    "group": "npc",
    "subcategory": "Military",
    "publicRelativePath": "assets/library/npcs/npc-guard.svg",
    "assetPath": "./assets/library/npcs/npc-guard.svg",
    "subject": "vigilant medieval town watch guard wearing a kettle helmet, chainmail tunic, belt, and sturdy boots holding a tall steel halberd spear",
    "npcRole": "guard",
    "cost": {
      "ink": 8,
      "coins": 15,
      "supplies": 0
    },
    "housingCost": 1,
    "foodUpkeep": 1,
    "canWork": true,
    "grantsWorkYield": true,
    "recommendedScale": 0.72,
    "defaultRoutine": "Stand watch at the town gatehouse, patrol past the treasury and tavern, inspect the watchtower, and rest at barracks.",
    "summary": "Steadfast watchman patrolling gates and streets."
  },
  {
    "id": "npc-knight",
    "name": "Sir Roland",
    "group": "npc",
    "subcategory": "Military",
    "publicRelativePath": "assets/library/npcs/npc-knight.svg",
    "assetPath": "./assets/library/npcs/npc-knight.svg",
    "subject": "noble armored medieval knight in plate surcoat, plumed helm, and armored greaves standing tall holding a broadsword and heraldic heater shield",
    "npcRole": "knight",
    "cost": {
      "ink": 11,
      "coins": 22,
      "supplies": 0
    },
    "housingCost": 1,
    "foodUpkeep": 1,
    "canWork": true,
    "grantsWorkYield": true,
    "recommendedScale": 0.72,
    "defaultRoutine": "Guard the royal castle, inspect the armory, tend mount at the stables, and patrol the citadel walls.",
    "summary": "Armored champion sworn to defend the realm."
  },
  {
    "id": "npc-archer",
    "name": "Archer Lyra",
    "group": "npc",
    "subcategory": "Military",
    "publicRelativePath": "assets/library/npcs/npc-archer.svg",
    "assetPath": "./assets/library/npcs/npc-archer.svg",
    "subject": "alert medieval garrison archer in hooded leather brigandine, shoulder quiver, and laced boots holding a ready wooden crossbow",
    "npcRole": "archer",
    "cost": {
      "ink": 9,
      "coins": 16,
      "supplies": 0
    },
    "housingCost": 1,
    "foodUpkeep": 1,
    "canWork": true,
    "grantsWorkYield": true,
    "recommendedScale": 0.72,
    "defaultRoutine": "Practice at the archery range, keep lookout atop the stone watchtower, visit the fletcher, and rest at barracks.",
    "summary": "Sharpshooter keeping watch from the battlements."
  },
  {
    "id": "npc-scout",
    "name": "Ranger Kael",
    "group": "npc",
    "subcategory": "Military",
    "publicRelativePath": "assets/library/npcs/npc-scout.svg",
    "assetPath": "./assets/library/npcs/npc-scout.svg",
    "subject": "nimble hooded medieval wilderness scout ranger in weathered cloak, leather pack, and tall trail boots holding a brass spyglass and staff",
    "npcRole": "scout",
    "cost": {
      "ink": 9,
      "coins": 16,
      "supplies": 0
    },
    "housingCost": 1,
    "foodUpkeep": 1,
    "canWork": true,
    "grantsWorkYield": true,
    "recommendedScale": 0.72,
    "defaultRoutine": "Survey the frontier from the wooden watchtower, report at the trading post, explore the woods, and rest.",
    "summary": "Pathfinder charting distant hills and valleys."
  },
  {
    "id": "npc-traveler",
    "name": "Traveler Sera",
    "group": "npc",
    "subcategory": "Military",
    "publicRelativePath": "assets/library/npcs/npc-traveler.svg",
    "assetPath": "./assets/library/npcs/npc-traveler.svg",
    "subject": "cloaked medieval wandering traveler wearing a wide brimmed felt hat, strapped rucksack, and dusty road boots holding a tall walking staff",
    "npcRole": "traveler",
    "cost": {
      "ink": 7,
      "coins": 14,
      "supplies": 0
    },
    "housingCost": 1,
    "foodUpkeep": 1,
    "canWork": true,
    "grantsWorkYield": true,
    "recommendedScale": 0.72,
    "defaultRoutine": "Arrive through the town gate, browse the bazaar stalls, dine at the coaching inn, and stroll the lanes.",
    "summary": "Wayfarer bringing news and trade from afar."
  },
  {
    "id": "npc-monk",
    "name": "Brother Julian",
    "group": "npc",
    "subcategory": "Scholars",
    "publicRelativePath": "assets/library/npcs/npc-monk.svg",
    "assetPath": "./assets/library/npcs/npc-monk.svg",
    "subject": "peaceful robed medieval monk with rope belt and sandals holding an open illuminated manuscript book",
    "npcRole": "monk",
    "cost": {
      "ink": 8,
      "coins": 14,
      "supplies": 0
    },
    "housingCost": 1,
    "foodUpkeep": 1,
    "canWork": true,
    "grantsWorkYield": true,
    "recommendedScale": 0.72,
    "defaultRoutine": "Copy manuscripts at the abbey, tend herbs in the garden, ring the chapel bell, and meditate.",
    "summary": "Devoted friar preserving chronicles and wisdom."
  },
  {
    "id": "npc-wizard",
    "name": "Archmage Alistair",
    "group": "npc",
    "subcategory": "Scholars",
    "publicRelativePath": "assets/library/npcs/npc-wizard.svg",
    "assetPath": "./assets/library/npcs/npc-wizard.svg",
    "subject": "tall bearded medieval fantasy wizard wearing a star-stitched pointed hat, sweeping robe, and curled boots holding a gnarled crystal-topped staff",
    "npcRole": "wizard",
    "cost": {
      "ink": 12,
      "coins": 22,
      "supplies": 0
    },
    "housingCost": 1,
    "foodUpkeep": 1,
    "canWork": true,
    "grantsWorkYield": true,
    "recommendedScale": 0.72,
    "defaultRoutine": "Study constellations at the wizard tower, confer at the university, buy vials at the alchemist, and stroll the plaza.",
    "summary": "Arcane master conjuring luminous ink and lore."
  },
  {
    "id": "npc-scholar",
    "name": "Professor Miriam",
    "group": "npc",
    "subcategory": "Scholars",
    "publicRelativePath": "assets/library/npcs/npc-scholar.svg",
    "assetPath": "./assets/library/npcs/npc-scholar.svg",
    "subject": "learned medieval university scholar wearing an academic hood, tailored robe, and buckled shoes holding a brass astrolabe and stacked books",
    "npcRole": "scholar",
    "cost": {
      "ink": 10,
      "coins": 18,
      "supplies": 0
    },
    "housingCost": 1,
    "foodUpkeep": 1,
    "canWork": true,
    "grantsWorkYield": true,
    "recommendedScale": 0.72,
    "defaultRoutine": "Lecture at the royal university, research maps at the scriptorium, consult the clockmaker, and rest.",
    "summary": "Geographer and astronomer advancing the atlas."
  },
  {
    "id": "npc-bard",
    "name": "Bard Julian",
    "group": "npc",
    "subcategory": "Scholars",
    "publicRelativePath": "assets/library/npcs/npc-bard.svg",
    "assetPath": "./assets/library/npcs/npc-bard.svg",
    "subject": "cheerful wandering medieval bard wearing a jaunty feathered cap, short cloak, breeches, and cuffed boots playing a wooden lute",
    "npcRole": "bard",
    "cost": {
      "ink": 8,
      "coins": 15,
      "supplies": 0
    },
    "housingCost": 1,
    "foodUpkeep": 1,
    "canWork": true,
    "grantsWorkYield": true,
    "recommendedScale": 0.72,
    "defaultRoutine": "Strum ballads at the tavern, perform on the playhouse stage, entertain by the fountain, and rest at the inn.",
    "summary": "Lute-strumming minstrel raising spirits and coins."
  },
  {
    "id": "npc-jester",
    "name": "Jester Pip",
    "group": "npc",
    "subcategory": "Scholars",
    "publicRelativePath": "assets/library/npcs/npc-jester.svg",
    "assetPath": "./assets/library/npcs/npc-jester.svg",
    "subject": "playful medieval court jester wearing a three-pointed belled motley cap, ruffled collar, and curled shoes juggling three wooden balls",
    "npcRole": "jester",
    "cost": {
      "ink": 7,
      "coins": 13,
      "supplies": 0
    },
    "housingCost": 1,
    "foodUpkeep": 1,
    "canWork": false,
    "grantsWorkYield": false,
    "recommendedScale": 0.72,
    "defaultRoutine": "Juggle in the town square, tell riddles outside the tavern, caper near the castle gate, and nap in the garden.",
    "summary": "Mischievous fool bringing laughter to every street."
  },
  {
    "id": "npc-mounted-knight",
    "name": "Champion Godfrey",
    "group": "npc",
    "subcategory": "Military",
    "publicRelativePath": "assets/library/npcs/npc-mounted-knight.svg",
    "assetPath": "./assets/library/npcs/npc-mounted-knight.svg",
    "subject": "heroic armored medieval knight in plumed helmet riding atop a caparisoned warhorse holding a tall pennant lance and shield",
    "npcRole": "knight",
    "cost": {
      "ink": 14,
      "coins": 28,
      "supplies": 0
    },
    "housingCost": 1,
    "foodUpkeep": 1,
    "canWork": true,
    "grantsWorkYield": true,
    "recommendedScale": 1.02,
    "defaultRoutine": "Parade along the grand highway, joust at the tournament arena, patrol between towns, and stable mount at the castle.",
    "summary": "Mounted paladin escorting trade across the realm."
  },
  {
    "id": "npc-cartographer",
    "name": "Master Cartographer",
    "group": "npc",
    "subcategory": "Scholars",
    "publicRelativePath": "assets/library/npcs/npc-cartographer.svg",
    "assetPath": "./assets/library/npcs/npc-cartographer.svg",
    "subject": "distinguished royal medieval cartographer wearing a hooded scholar cloak, satchel, and tall boots holding a rolled atlas parchment, brass compass dividers, and quill",
    "npcRole": "scribe",
    "cost": {
      "ink": 12,
      "coins": 20,
      "supplies": 0
    },
    "housingCost": 1,
    "foodUpkeep": 1,
    "canWork": true,
    "grantsWorkYield": true,
    "isRuler": true,
    "recommendedScale": 0.72,
    "defaultRoutine": "Survey landmarks from the observatory, draft atlases at the scriptorium, inspect the compass plaza, and advise at the keep.",
    "summary": "Legendary mapmaker chronicling the entire world."
  },
  {
    "id": "tree-oak",
    "name": "Ancient Oak Tree",
    "group": "nature",
    "subcategory": "Trees",
    "publicRelativePath": "assets/library/nature/tree-oak.svg",
    "assetPath": "./assets/library/nature/tree-oak.svg",
    "subject": "ancient gnarled medieval oak tree with wide lush leafy crown, sturdy textured trunk, and spreading roots",
    "category": "nature",
    "sizeCategory": "medium",
    "recommendedScale": 1,
    "cost": {
      "ink": 4,
      "coins": 4,
      "supplies": 0
    },
    "housingSlots": 0,
    "concealsInside": false,
    "summary": "Classic spreading village oak tree."
  },
  {
    "id": "tree-pine",
    "name": "Alpine Pine Tree",
    "group": "nature",
    "subcategory": "Trees",
    "publicRelativePath": "assets/library/nature/tree-pine.svg",
    "assetPath": "./assets/library/nature/tree-pine.svg",
    "subject": "tall conical evergreen medieval alpine pine spruce tree with layered needle boughs and straight trunk",
    "category": "nature",
    "sizeCategory": "medium",
    "recommendedScale": 0.96,
    "cost": {
      "ink": 4,
      "coins": 4,
      "supplies": 0
    },
    "housingSlots": 0,
    "concealsInside": false,
    "summary": "Tall northern evergreen pine tree."
  },
  {
    "id": "tree-pine-cluster",
    "name": "Evergreen Pine Grove",
    "group": "nature",
    "subcategory": "Trees",
    "publicRelativePath": "assets/library/nature/tree-pine-cluster.svg",
    "assetPath": "./assets/library/nature/tree-pine-cluster.svg",
    "subject": "dense woodland cluster of three tall staggered medieval evergreen pine trees with small mossy rocks at the base",
    "category": "nature",
    "sizeCategory": "large",
    "recommendedScale": 1.25,
    "cost": {
      "ink": 7,
      "coins": 7,
      "supplies": 0
    },
    "housingSlots": 0,
    "concealsInside": false,
    "visitYield": {
      "ink": 0,
      "coins": 0,
      "supplies": 2
    },
    "summary": "Thick pine copse for painting deep forests."
  },
  {
    "id": "tree-birch",
    "name": "Silver Birch Grove",
    "group": "nature",
    "subcategory": "Trees",
    "publicRelativePath": "assets/library/nature/tree-birch.svg",
    "assetPath": "./assets/library/nature/tree-birch.svg",
    "subject": "pair of slender white-barked medieval silver birch trees with delicate airy leaf canopies and ferns at the roots",
    "category": "nature",
    "sizeCategory": "medium",
    "recommendedScale": 1.02,
    "cost": {
      "ink": 5,
      "coins": 5,
      "supplies": 0
    },
    "housingSlots": 0,
    "concealsInside": false,
    "summary": "Graceful pale-barked woodland birches."
  },
  {
    "id": "tree-willow",
    "name": "Weeping Willow",
    "group": "nature",
    "subcategory": "Trees",
    "publicRelativePath": "assets/library/nature/tree-willow.svg",
    "assetPath": "./assets/library/nature/tree-willow.svg",
    "subject": "graceful medieval riverside weeping willow tree with sweeping cascading vine-like foliage drapes and thick trunk",
    "category": "nature",
    "sizeCategory": "medium",
    "recommendedScale": 1.08,
    "cost": {
      "ink": 5,
      "coins": 5,
      "supplies": 0
    },
    "housingSlots": 0,
    "concealsInside": false,
    "summary": "Drooping willow ideal beside ponds and streams."
  },
  {
    "id": "tree-apple",
    "name": "Apple Orchard Tree",
    "group": "nature",
    "subcategory": "Trees",
    "publicRelativePath": "assets/library/nature/tree-apple.svg",
    "assetPath": "./assets/library/nature/tree-apple.svg",
    "subject": "lush round-crowned medieval apple orchard tree dotted with hanging fruit and a wooden basket underneath",
    "category": "nature",
    "sizeCategory": "medium",
    "recommendedScale": 0.94,
    "cost": {
      "ink": 5,
      "coins": 6,
      "supplies": 0
    },
    "housingSlots": 0,
    "concealsInside": false,
    "visitYield": {
      "ink": 0,
      "coins": 1,
      "supplies": 2
    },
    "summary": "Fruitful orchard tree yielding fresh harvest."
  },
  {
    "id": "tree-cherry-blossom",
    "name": "Spring Blossom Tree",
    "group": "nature",
    "subcategory": "Trees",
    "publicRelativePath": "assets/library/nature/tree-cherry-blossom.svg",
    "assetPath": "./assets/library/nature/tree-cherry-blossom.svg",
    "subject": "graceful crooked medieval flowering blossom tree covered in delicate flower clusters with drifting petals",
    "category": "nature",
    "sizeCategory": "medium",
    "recommendedScale": 1.02,
    "cost": {
      "ink": 6,
      "coins": 6,
      "supplies": 0
    },
    "housingSlots": 0,
    "concealsInside": false,
    "summary": "Blooming ornamental tree brightening town squares."
  },
  {
    "id": "tree-autumn-grove",
    "name": "Woodland Oak Copse",
    "group": "nature",
    "subcategory": "Trees",
    "publicRelativePath": "assets/library/nature/tree-autumn-grove.svg",
    "assetPath": "./assets/library/nature/tree-autumn-grove.svg",
    "subject": "cluster of three broad-leafed medieval deciduous woodland trees with rich layered canopy and tangled roots",
    "category": "nature",
    "sizeCategory": "large",
    "recommendedScale": 1.28,
    "cost": {
      "ink": 7,
      "coins": 7,
      "supplies": 0
    },
    "housingSlots": 0,
    "concealsInside": false,
    "visitYield": {
      "ink": 0,
      "coins": 0,
      "supplies": 2
    },
    "summary": "Broad-leafed forest cluster for lush wilderness."
  },
  {
    "id": "tree-giant-elder",
    "name": "Colossal Elder World-Tree",
    "group": "nature",
    "subcategory": "Trees",
    "publicRelativePath": "assets/library/nature/tree-giant-elder.svg",
    "assetPath": "./assets/library/nature/tree-giant-elder.svg",
    "subject": "colossal ancient fantasy giant elder oak tree with vast gnarled hollow roots, sprawling majestic canopy, and tiny hanging lanterns",
    "category": "nature",
    "sizeCategory": "grand",
    "recommendedScale": 1.75,
    "cost": {
      "ink": 22,
      "coins": 30,
      "supplies": 6
    },
    "housingSlots": 0,
    "concealsInside": false,
    "visitYield": {
      "ink": 4,
      "coins": 1,
      "supplies": 2
    },
    "summary": "Sacred monumental fantasy tree anchoring an enchanted glade."
  },
  {
    "id": "flowers-meadow",
    "name": "Wildflower Clump",
    "group": "nature",
    "subcategory": "Flora",
    "publicRelativePath": "assets/library/nature/flowers-meadow.svg",
    "assetPath": "./assets/library/nature/flowers-meadow.svg",
    "subject": "delicate meadow tuft of tall wildflowers, daisies, and swaying pasture grass blades",
    "category": "nature",
    "sizeCategory": "small",
    "recommendedScale": 0.58,
    "cost": {
      "ink": 2,
      "coins": 2,
      "supplies": 0
    },
    "housingSlots": 0,
    "concealsInside": false,
    "summary": "Blooming meadow patch softening open ground."
  },
  {
    "id": "wheat-patch",
    "name": "Golden Wheat Field",
    "group": "nature",
    "subcategory": "Flora",
    "publicRelativePath": "assets/library/nature/wheat-patch.svg",
    "assetPath": "./assets/library/nature/wheat-patch.svg",
    "subject": "neat square patch of tall swaying medieval wheat grain stalks with bundled sheaves",
    "category": "nature",
    "sizeCategory": "medium",
    "recommendedScale": 1.05,
    "cost": {
      "ink": 4,
      "coins": 5,
      "supplies": 0
    },
    "housingSlots": 0,
    "concealsInside": false,
    "visitYield": {
      "ink": 0,
      "coins": 1,
      "supplies": 3
    },
    "summary": "Ripening grain patch expanding farm production."
  },
  {
    "id": "vegetable-garden",
    "name": "Cottage Vegetable Plot",
    "group": "nature",
    "subcategory": "Flora",
    "publicRelativePath": "assets/library/nature/vegetable-garden.svg",
    "assetPath": "./assets/library/nature/vegetable-garden.svg",
    "subject": "neat medieval raised wooden garden bed growing round pumpkins, leafy cabbages, and carrot tops",
    "category": "nature",
    "sizeCategory": "small",
    "recommendedScale": 0.85,
    "cost": {
      "ink": 4,
      "coins": 5,
      "supplies": 0
    },
    "housingSlots": 0,
    "concealsInside": false,
    "visitYield": {
      "ink": 0,
      "coins": 0,
      "supplies": 2
    },
    "summary": "Tidy kitchen garden beside village cottages."
  },
  {
    "id": "rock-outcrop",
    "name": "Craggy Cliff Outcrop",
    "group": "nature",
    "subcategory": "Terrain",
    "publicRelativePath": "assets/library/nature/rock-outcrop.svg",
    "assetPath": "./assets/library/nature/rock-outcrop.svg",
    "subject": "rugged jagged medieval rocky cliff crag formation with fractured stone strata and sparse pine scrub",
    "category": "nature",
    "sizeCategory": "medium",
    "recommendedScale": 1.1,
    "cost": {
      "ink": 6,
      "coins": 5,
      "supplies": 0
    },
    "housingSlots": 0,
    "concealsInside": false,
    "summary": "Dramatic rocky escarpment for rugged regions."
  },
  {
    "id": "rolling-hills",
    "name": "Rolling Meadow Hills",
    "group": "nature",
    "subcategory": "Terrain",
    "publicRelativePath": "assets/library/nature/rolling-hills.svg",
    "assetPath": "./assets/library/nature/rolling-hills.svg",
    "subject": "pair of gentle overlapping medieval cartography grassy rolling hills with fine contour pen hatching",
    "category": "nature",
    "sizeCategory": "large",
    "recommendedScale": 1.35,
    "cost": {
      "ink": 6,
      "coins": 5,
      "supplies": 0
    },
    "housingSlots": 0,
    "concealsInside": false,
    "summary": "Classic hand-inked rolling hills for countryside."
  },
  {
    "id": "mountain-peak",
    "name": "Alpine Mountain Peak",
    "group": "nature",
    "subcategory": "Terrain",
    "publicRelativePath": "assets/library/nature/mountain-peak.svg",
    "assetPath": "./assets/library/nature/mountain-peak.svg",
    "subject": "tall dramatic jagged medieval snow-capped mountain peak with crisp ridge line and hatched shadow slope",
    "category": "nature",
    "sizeCategory": "large",
    "recommendedScale": 1.45,
    "cost": {
      "ink": 9,
      "coins": 8,
      "supplies": 0
    },
    "housingSlots": 0,
    "concealsInside": false,
    "summary": "Single soaring peak for highland horizons."
  },
  {
    "id": "mountain-range",
    "name": "Triple Mountain Spine",
    "group": "nature",
    "subcategory": "Terrain",
    "publicRelativePath": "assets/library/nature/mountain-range.svg",
    "assetPath": "./assets/library/nature/mountain-range.svg",
    "subject": "majestic triple-peaked medieval cartography alpine mountain range with craggy ridges and valley foothills",
    "category": "nature",
    "sizeCategory": "grand",
    "recommendedScale": 1.8,
    "cost": {
      "ink": 14,
      "coins": 12,
      "supplies": 0
    },
    "housingSlots": 0,
    "concealsInside": false,
    "summary": "Sweeping mountain spine dividing regions and realms."
  },
  {
    "id": "pond-lily",
    "name": "Village Lily Pond",
    "group": "nature",
    "subcategory": "Water & Wildlife",
    "publicRelativePath": "assets/library/nature/pond-lily.svg",
    "assetPath": "./assets/library/nature/pond-lily.svg",
    "subject": "tranquil oval medieval village pond with delicate water ripples, floating lily pads, stones, and shoreline reeds",
    "category": "nature",
    "sizeCategory": "medium",
    "recommendedScale": 1.15,
    "cost": {
      "ink": 6,
      "coins": 6,
      "supplies": 0
    },
    "housingSlots": 0,
    "concealsInside": false,
    "summary": "Serene pond adding calm waters to town or meadow."
  },
  {
    "id": "waterfall-cliff",
    "name": "Rocky Cliff Waterfall",
    "group": "nature",
    "subcategory": "Water & Wildlife",
    "publicRelativePath": "assets/library/nature/waterfall-cliff.svg",
    "assetPath": "./assets/library/nature/waterfall-cliff.svg",
    "subject": "cascading medieval hillside rocky cliff waterfall pouring foaming ribbons of water into a rippled stone plunge pool",
    "category": "nature",
    "sizeCategory": "large",
    "recommendedScale": 1.35,
    "cost": {
      "ink": 12,
      "coins": 12,
      "supplies": 0
    },
    "housingSlots": 0,
    "concealsInside": false,
    "visitYield": {
      "ink": 2,
      "coins": 0,
      "supplies": 1
    },
    "summary": "Scenic cascading waterfall for mountain valleys."
  },
  {
    "id": "herd-sheep",
    "name": "Grazing Sheep Flock",
    "group": "nature",
    "subcategory": "Water & Wildlife",
    "publicRelativePath": "assets/library/nature/herd-sheep.svg",
    "assetPath": "./assets/library/nature/herd-sheep.svg",
    "subject": "small pastoral group of three fluffy woolly medieval sheep grazing peacefully on a grassy tuft",
    "category": "nature",
    "sizeCategory": "small",
    "recommendedScale": 0.78,
    "cost": {
      "ink": 5,
      "coins": 7,
      "supplies": 0
    },
    "housingSlots": 0,
    "concealsInside": false,
    "visitYield": {
      "ink": 0,
      "coins": 1,
      "supplies": 2
    },
    "summary": "Peaceful woolly flock dotting hillside pastures."
  },
  {
    "id": "deer-stag",
    "name": "Forest Stag",
    "group": "nature",
    "subcategory": "Water & Wildlife",
    "publicRelativePath": "assets/library/nature/deer-stag.svg",
    "assetPath": "./assets/library/nature/deer-stag.svg",
    "subject": "noble standing medieval woodland stag deer with branching antlers amidst ferns and tall grass",
    "category": "nature",
    "sizeCategory": "small",
    "recommendedScale": 0.78,
    "cost": {
      "ink": 5,
      "coins": 6,
      "supplies": 0
    },
    "housingSlots": 0,
    "concealsInside": false,
    "summary": "Graceful forest stag roaming ancient woods."
  },
  {
    "id": "pasture-cow",
    "name": "Pasture Dairy Cow",
    "group": "nature",
    "subcategory": "Water & Wildlife",
    "publicRelativePath": "assets/library/nature/pasture-cow.svg",
    "assetPath": "./assets/library/nature/pasture-cow.svg",
    "subject": "gentle standing medieval spotted dairy cow grazing beside a small wooden water trough",
    "category": "nature",
    "sizeCategory": "small",
    "recommendedScale": 0.8,
    "cost": {
      "ink": 5,
      "coins": 8,
      "supplies": 0
    },
    "housingSlots": 0,
    "concealsInside": false,
    "visitYield": {
      "ink": 0,
      "coins": 1,
      "supplies": 2
    },
    "summary": "Sturdy pasture cow enriching farmsteads."
  },
  {
    "id": "river-bend-stream",
    "name": "Meadow Brook Bend",
    "group": "nature",
    "subcategory": "Water & Wildlife",
    "publicRelativePath": "assets/library/nature/river-bend-stream.svg",
    "assetPath": "./assets/library/nature/river-bend-stream.svg",
    "subject": "curving hand-inked countryside brook stream with gentle water ripples, stepping stones, and shoreline grass tufts",
    "category": "nature",
    "sizeCategory": "medium",
    "recommendedScale": 1.18,
    "cost": {
      "ink": 5,
      "coins": 4,
      "supplies": 0
    },
    "housingSlots": 0,
    "concealsInside": false,
    "summary": "Babbling stream segment for painting meadow valleys."
  },
  {
    "id": "road-swatch-cobblestone",
    "name": "Cobblestone Paving",
    "group": "road",
    "subcategory": "Road Styles",
    "publicRelativePath": "assets/library/roads/road-swatch-cobblestone.svg",
    "assetPath": "./assets/library/roads/road-swatch-cobblestone.svg",
    "subject": "seamless top-down hand-inked medieval rounded cobblestone stone paving pattern tile",
    "category": "landmark",
    "roadStyleKind": "cobblestone",
    "cost": {
      "ink": 4,
      "coins": 6,
      "supplies": 0
    },
    "summary": "Classic rounded medieval town cobblestones."
  },
  {
    "id": "road-swatch-dirt",
    "name": "Country Dirt Track",
    "group": "road",
    "subcategory": "Road Styles",
    "publicRelativePath": "assets/library/roads/road-swatch-dirt.svg",
    "assetPath": "./assets/library/roads/road-swatch-dirt.svg",
    "subject": "seamless top-down hand-inked worn country dirt road track with tiny pebbles and grass tufts texture tile",
    "category": "landmark",
    "roadStyleKind": "dirt",
    "cost": {
      "ink": 2,
      "coins": 2,
      "supplies": 0
    },
    "summary": "Humble beaten earth footpath and cart lane."
  },
  {
    "id": "road-swatch-flagstone",
    "name": "Cut Flagstone Lane",
    "group": "road",
    "subcategory": "Road Styles",
    "publicRelativePath": "assets/library/roads/road-swatch-flagstone.svg",
    "assetPath": "./assets/library/roads/road-swatch-flagstone.svg",
    "subject": "seamless top-down hand-inked fitted rectangular medieval stone flagstone pavement pattern tile",
    "category": "landmark",
    "roadStyleKind": "stone",
    "cost": {
      "ink": 5,
      "coins": 8,
      "supplies": 0
    },
    "summary": "Dressed ashlar flagstones for grand plazas."
  },
  {
    "id": "road-swatch-plank",
    "name": "Timber Boardwalk",
    "group": "road",
    "subcategory": "Road Styles",
    "publicRelativePath": "assets/library/roads/road-swatch-plank.svg",
    "assetPath": "./assets/library/roads/road-swatch-plank.svg",
    "subject": "seamless top-down hand-inked weathered wooden timber boardwalk planks with nail heads texture tile",
    "category": "landmark",
    "roadStyleKind": "plank",
    "cost": {
      "ink": 4,
      "coins": 5,
      "supplies": 1
    },
    "summary": "Wooden plank walkway for docks and marshes."
  },
  {
    "id": "road-swatch-royal-carpet",
    "name": "Royal Processional Carpet",
    "group": "road",
    "subcategory": "Road Styles",
    "publicRelativePath": "assets/library/roads/road-swatch-royal-carpet.svg",
    "assetPath": "./assets/library/roads/road-swatch-royal-carpet.svg",
    "subject": "seamless top-down hand-inked ornate woven royal tapestry runner carpet with decorative bordered fringe pattern tile",
    "category": "landmark",
    "roadStyleKind": "royal_carpet",
    "cost": {
      "ink": 8,
      "coins": 14,
      "supplies": 0
    },
    "summary": "Ceremonial woven runner leading to the throne."
  },
  {
    "id": "road-swatch-brick",
    "name": "Herringbone Brick Path",
    "group": "road",
    "subcategory": "Road Styles",
    "publicRelativePath": "assets/library/roads/road-swatch-brick.svg",
    "assetPath": "./assets/library/roads/road-swatch-brick.svg",
    "subject": "seamless top-down hand-inked medieval herringbone clay brick alleyway paving pattern tile",
    "category": "landmark",
    "roadStyleKind": "custom",
    "cost": {
      "ink": 5,
      "coins": 8,
      "supplies": 0
    },
    "summary": "Warm herringbone brick lane for craft quarters."
  },
  {
    "id": "road-swatch-stepping-stones",
    "name": "Garden Stepping Stones",
    "group": "road",
    "subcategory": "Road Styles",
    "publicRelativePath": "assets/library/roads/road-swatch-stepping-stones.svg",
    "assetPath": "./assets/library/roads/road-swatch-stepping-stones.svg",
    "subject": "seamless top-down hand-inked irregular flat garden stepping stones surrounded by meadow pebbles texture tile",
    "category": "landmark",
    "roadStyleKind": "custom",
    "cost": {
      "ink": 3,
      "coins": 4,
      "supplies": 0
    },
    "summary": "Charming garden footpath between orchards and cottages."
  },
  {
    "id": "road-swatch-gravel",
    "name": "Imperial Gravel Highway",
    "group": "road",
    "subcategory": "Road Styles",
    "publicRelativePath": "assets/library/roads/road-swatch-gravel.svg",
    "assetPath": "./assets/library/roads/road-swatch-gravel.svg",
    "subject": "seamless top-down hand-inked Roman imperial gravel highway with curb stones and fine pebbles texture tile",
    "category": "landmark",
    "roadStyleKind": "stone",
    "cost": {
      "ink": 4,
      "coins": 6,
      "supplies": 0
    },
    "summary": "Durable cross-country trade highway."
  },
  {
    "id": "road-swatch-marble",
    "name": "White Marble Promenade",
    "group": "road",
    "subcategory": "Road Styles",
    "publicRelativePath": "assets/library/roads/road-swatch-marble.svg",
    "assetPath": "./assets/library/roads/road-swatch-marble.svg",
    "subject": "seamless top-down hand-inked pale medieval marble paving with large fitted stone slabs, subtle veins, and narrow joints",
    "category": "landmark",
    "roadStyleKind": "stone",
    "cost": {
      "ink": 7,
      "coins": 12,
      "supplies": 0
    },
    "summary": "Elegant pale stone paving for palaces and grand squares."
  },
  {
    "id": "road-swatch-mosaic",
    "name": "Guildhall Mosaic Walk",
    "group": "road",
    "subcategory": "Road Styles",
    "publicRelativePath": "assets/library/roads/road-swatch-mosaic.svg",
    "assetPath": "./assets/library/roads/road-swatch-mosaic.svg",
    "subject": "seamless top-down hand-inked medieval geometric mosaic pavement tile with repeating interlaced stone bands",
    "category": "landmark",
    "roadStyleKind": "custom",
    "cost": {
      "ink": 8,
      "coins": 13,
      "supplies": 0
    },
    "summary": "Decorative mosaic surface for guild courtyards and halls."
  },
  {
    "id": "bridge-stone-arch",
    "name": "Stone Arch Bridge",
    "group": "landmark",
    "subcategory": "Bridges",
    "publicRelativePath": "assets/library/landmarks/bridge-stone-arch.svg",
    "assetPath": "./assets/library/landmarks/bridge-stone-arch.svg",
    "subject": "arched medieval cut-stone footbridge with low stone parapets, keystone arch, and gentle water ripples beneath",
    "category": "landmark",
    "sizeCategory": "medium",
    "recommendedScale": 1.15,
    "cost": {
      "ink": 10,
      "coins": 15,
      "supplies": 4
    },
    "housingSlots": 0,
    "concealsInside": false,
    "supportsRest": false,
    "summary": "Sturdy arched stone bridge spanning streams and canals."
  },
  {
    "id": "bridge-wooden-plank",
    "name": "Timber Beam Bridge",
    "group": "landmark",
    "subcategory": "Bridges",
    "publicRelativePath": "assets/library/landmarks/bridge-wooden-plank.svg",
    "assetPath": "./assets/library/landmarks/bridge-wooden-plank.svg",
    "subject": "rustic medieval wooden plank river bridge with braced timber posts and horizontal log handrails",
    "category": "landmark",
    "sizeCategory": "medium",
    "recommendedScale": 1.1,
    "cost": {
      "ink": 7,
      "coins": 10,
      "supplies": 3
    },
    "housingSlots": 0,
    "concealsInside": false,
    "supportsRest": false,
    "summary": "Simple timber footbridge for village brooks."
  },
  {
    "id": "bridge-covered",
    "name": "Covered Timber Bridge",
    "group": "landmark",
    "subcategory": "Bridges",
    "publicRelativePath": "assets/library/landmarks/bridge-covered.svg",
    "assetPath": "./assets/library/landmarks/bridge-covered.svg",
    "subject": "picturesque medieval covered wooden river bridge with pitched shingled roof, side windows, and stone piers",
    "category": "landmark",
    "sizeCategory": "large",
    "recommendedScale": 1.26,
    "cost": {
      "ink": 14,
      "coins": 22,
      "supplies": 6
    },
    "housingSlots": 0,
    "concealsInside": false,
    "supportsRest": false,
    "summary": "Roofed wooden crossing sheltering travelers from rain."
  },
  {
    "id": "bridge-drawbridge",
    "name": "Fortified Drawbridge",
    "group": "landmark",
    "subcategory": "Bridges",
    "publicRelativePath": "assets/library/landmarks/bridge-drawbridge.svg",
    "assetPath": "./assets/library/landmarks/bridge-drawbridge.svg",
    "subject": "heavy timber medieval castle moat drawbridge with iron lifting chains, oak planks, and stone abutment posts",
    "category": "landmark",
    "sizeCategory": "medium",
    "recommendedScale": 1.16,
    "cost": {
      "ink": 12,
      "coins": 18,
      "supplies": 5
    },
    "housingSlots": 0,
    "concealsInside": false,
    "supportsRest": false,
    "summary": "Iron-chained fortress drawbridge spanning moats."
  },
  {
    "id": "well-stone",
    "name": "Stone Village Well",
    "group": "landmark",
    "subcategory": "Town Props",
    "publicRelativePath": "assets/library/landmarks/well-stone.svg",
    "assetPath": "./assets/library/landmarks/well-stone.svg",
    "subject": "medieval round stone village wishing well with pitched wooden shingle roof, crank axle, and hanging rope bucket",
    "category": "landmark",
    "sizeCategory": "small",
    "recommendedScale": 0.72,
    "cost": {
      "ink": 5,
      "coins": 8,
      "supplies": 1
    },
    "housingSlots": 0,
    "concealsInside": false,
    "supportsRest": true,
    "visitYield": {
      "ink": 0,
      "coins": 1,
      "supplies": 1
    },
    "summary": "Central stone well where townsfolk gather to chat."
  },
  {
    "id": "fountain-tiered",
    "name": "Town Square Fountain",
    "group": "landmark",
    "subcategory": "Town Props",
    "publicRelativePath": "assets/library/landmarks/fountain-tiered.svg",
    "assetPath": "./assets/library/landmarks/fountain-tiered.svg",
    "subject": "ornate carved medieval tiered stone plaza fountain with graceful arcing water jets splashing into an octagonal basin",
    "category": "landmark",
    "sizeCategory": "medium",
    "recommendedScale": 0.96,
    "cost": {
      "ink": 12,
      "coins": 20,
      "supplies": 2
    },
    "housingSlots": 0,
    "concealsInside": false,
    "supportsRest": true,
    "visitYield": {
      "ink": 1,
      "coins": 1,
      "supplies": 0
    },
    "summary": "Elegant plaza centerpiece boosting town charm."
  },
  {
    "id": "statue-knight",
    "name": "Knight Monument Statue",
    "group": "landmark",
    "subcategory": "Monuments",
    "publicRelativePath": "assets/library/landmarks/statue-knight.svg",
    "assetPath": "./assets/library/landmarks/statue-knight.svg",
    "subject": "heroic carved stone statue of an armored medieval knight resting on a broadsword atop a stepped square pedestal",
    "category": "landmark",
    "sizeCategory": "small",
    "recommendedScale": 0.85,
    "cost": {
      "ink": 12,
      "coins": 22,
      "supplies": 3
    },
    "housingSlots": 0,
    "concealsInside": false,
    "supportsRest": false,
    "visitYield": {
      "ink": 2,
      "coins": 0,
      "supplies": 0
    },
    "summary": "Commemorative stone monument honoring realm heroes."
  },
  {
    "id": "obelisk-ancient",
    "name": "Carved Rune Obelisk",
    "group": "landmark",
    "subcategory": "Monuments",
    "publicRelativePath": "assets/library/landmarks/obelisk-ancient.svg",
    "assetPath": "./assets/library/landmarks/obelisk-ancient.svg",
    "subject": "tall weathered tapering ancient stone obelisk engraved with subtle medieval cartographic runes on a stepped plinth",
    "category": "landmark",
    "sizeCategory": "small",
    "recommendedScale": 0.86,
    "cost": {
      "ink": 10,
      "coins": 16,
      "supplies": 2
    },
    "housingSlots": 0,
    "concealsInside": false,
    "supportsRest": false,
    "visitYield": {
      "ink": 2,
      "coins": 0,
      "supplies": 0
    },
    "summary": "Mysterious standing obelisk marking ancient sites."
  },
  {
    "id": "stone-circle",
    "name": "Ancient Megalith Ring",
    "group": "landmark",
    "subcategory": "Monuments",
    "publicRelativePath": "assets/library/landmarks/stone-circle.svg",
    "assetPath": "./assets/library/landmarks/stone-circle.svg",
    "subject": "ancient weathered ring of standing mossy megalith stone pillars and lintel arch in a grassy clearing",
    "category": "landmark",
    "sizeCategory": "large",
    "recommendedScale": 1.28,
    "cost": {
      "ink": 14,
      "coins": 18,
      "supplies": 0
    },
    "housingSlots": 0,
    "concealsInside": false,
    "supportsRest": false,
    "visitYield": {
      "ink": 3,
      "coins": 0,
      "supplies": 0
    },
    "summary": "Prehistoric standing stone circle steeped in lore."
  },
  {
    "id": "gazebo-pavilion",
    "name": "Garden Gazebo Pavilion",
    "group": "landmark",
    "subcategory": "Town Props",
    "publicRelativePath": "assets/library/landmarks/gazebo-pavilion.svg",
    "assetPath": "./assets/library/landmarks/gazebo-pavilion.svg",
    "subject": "ornate octagonal medieval wooden garden gazebo pavilion with scalloped shingled roof, slender lattice posts, and bench",
    "category": "landmark",
    "sizeCategory": "medium",
    "recommendedScale": 0.96,
    "cost": {
      "ink": 10,
      "coins": 16,
      "supplies": 3
    },
    "housingSlots": 0,
    "concealsInside": false,
    "supportsRest": true,
    "summary": "Sheltered park pavilion for resting and lute music."
  },
  {
    "id": "sundial-plaza",
    "name": "Stone Sundial Pedestal",
    "group": "landmark",
    "subcategory": "Town Props",
    "publicRelativePath": "assets/library/landmarks/sundial-plaza.svg",
    "assetPath": "./assets/library/landmarks/sundial-plaza.svg",
    "subject": "carved stone medieval courtyard sundial pedestal with triangular brass gnomon and circular paved base",
    "category": "landmark",
    "sizeCategory": "small",
    "recommendedScale": 0.62,
    "cost": {
      "ink": 6,
      "coins": 10,
      "supplies": 1
    },
    "housingSlots": 0,
    "concealsInside": false,
    "supportsRest": false,
    "summary": "Refined stone timepiece for gardens and squares."
  },
  {
    "id": "shrine-roadside",
    "name": "Wayside Lantern Shrine",
    "group": "landmark",
    "subcategory": "Monuments",
    "publicRelativePath": "assets/library/landmarks/shrine-roadside.svg",
    "assetPath": "./assets/library/landmarks/shrine-roadside.svg",
    "subject": "small covered medieval stone roadside shrine niche with pitched roof, carved pillar, and hanging lantern",
    "category": "landmark",
    "sizeCategory": "small",
    "recommendedScale": 0.68,
    "cost": {
      "ink": 6,
      "coins": 9,
      "supplies": 1
    },
    "housingSlots": 0,
    "concealsInside": false,
    "supportsRest": false,
    "visitYield": {
      "ink": 1,
      "coins": 0,
      "supplies": 0
    },
    "summary": "Peaceful wayside shrine guiding passing pilgrims."
  },
  {
    "id": "notice-board",
    "name": "Town Notice Board & Bell",
    "group": "landmark",
    "subcategory": "Town Props",
    "publicRelativePath": "assets/library/landmarks/notice-board.svg",
    "assetPath": "./assets/library/landmarks/notice-board.svg",
    "subject": "medieval roofed wooden town square proclamation notice board pinned with parchment decrees and a small hanging brass town bell",
    "category": "landmark",
    "sizeCategory": "small",
    "recommendedScale": 0.68,
    "cost": {
      "ink": 5,
      "coins": 8,
      "supplies": 1
    },
    "housingSlots": 0,
    "concealsInside": false,
    "supportsRest": false,
    "summary": "Town square board posting royal charters and news."
  },
  {
    "id": "signpost-crossroads",
    "name": "Crossroads Signpost",
    "group": "landmark",
    "subcategory": "Road Props",
    "publicRelativePath": "assets/library/landmarks/signpost-crossroads.svg",
    "assetPath": "./assets/library/landmarks/signpost-crossroads.svg",
    "subject": "rustic medieval wooden crossroads directional signpost with three pointed wooden arrow boards and stone base",
    "category": "landmark",
    "sizeCategory": "small",
    "recommendedScale": 0.56,
    "cost": {
      "ink": 3,
      "coins": 4,
      "supplies": 0
    },
    "housingSlots": 0,
    "concealsInside": false,
    "supportsRest": false,
    "summary": "Directional road sign pointing toward neighboring towns."
  },
  {
    "id": "lamppost-iron",
    "name": "Wrought-Iron Lamppost",
    "group": "landmark",
    "subcategory": "Road Props",
    "publicRelativePath": "assets/library/landmarks/lamppost-iron.svg",
    "assetPath": "./assets/library/landmarks/lamppost-iron.svg",
    "subject": "slender medieval wrought-iron street lantern post with curved scroll bracket and hanging hexagonal glass oil lamp",
    "category": "landmark",
    "sizeCategory": "small",
    "recommendedScale": 0.54,
    "cost": {
      "ink": 3,
      "coins": 5,
      "supplies": 0
    },
    "housingSlots": 0,
    "concealsInside": false,
    "supportsRest": false,
    "summary": "Lantern post illuminating lanes and market plazas."
  },
  {
    "id": "campfire-tent",
    "name": "Traveler's Camp & Tent",
    "group": "landmark",
    "subcategory": "Road Props",
    "publicRelativePath": "assets/library/landmarks/campfire-tent.svg",
    "assetPath": "./assets/library/landmarks/campfire-tent.svg",
    "subject": "medieval pitched canvas traveler tent with wooden poles beside a stone-ringed crackling campfire and bedroll",
    "category": "landmark",
    "sizeCategory": "medium",
    "recommendedScale": 0.94,
    "cost": {
      "ink": 6,
      "coins": 9,
      "supplies": 2
    },
    "housingSlots": 0,
    "concealsInside": false,
    "supportsRest": true,
    "summary": "Cozy wayside camp for scouts and frontier settlers."
  },
  {
    "id": "wagon-covered",
    "name": "Covered Merchant Wagon",
    "group": "landmark",
    "subcategory": "Road Props",
    "publicRelativePath": "assets/library/landmarks/wagon-covered.svg",
    "assetPath": "./assets/library/landmarks/wagon-covered.svg",
    "subject": "wooden spoked-wheel medieval covered merchant supply wagon with arched canvas hoop top, wooden seat, and cargo chest",
    "category": "landmark",
    "sizeCategory": "medium",
    "recommendedScale": 0.92,
    "cost": {
      "ink": 8,
      "coins": 14,
      "supplies": 2
    },
    "housingSlots": 0,
    "concealsInside": false,
    "supportsRest": false,
    "visitYield": {
      "ink": 0,
      "coins": 2,
      "supplies": 1
    },
    "summary": "Trade wagon carrying wares along regional highways."
  },
  {
    "id": "ship-rowboat",
    "name": "Wooden Rowboat",
    "group": "sea",
    "subcategory": "Ships",
    "publicRelativePath": "assets/library/sea/ship-rowboat.svg",
    "assetPath": "./assets/library/sea/ship-rowboat.svg",
    "subject": "small rustic medieval wooden fishing rowboat with two oars and coiled rope floating gently on waves",
    "category": "creative",
    "sizeCategory": "small",
    "recommendedScale": 0.74,
    "cost": {
      "ink": 5,
      "coins": 8,
      "supplies": 2
    },
    "housingSlots": 0,
    "concealsInside": false,
    "summary": "Humble coastal fishing skiff."
  },
  {
    "id": "ship-cog",
    "name": "Merchant Cog Ship",
    "group": "sea",
    "subcategory": "Ships",
    "publicRelativePath": "assets/library/sea/ship-cog.svg",
    "assetPath": "./assets/library/sea/ship-cog.svg",
    "subject": "sturdy medieval single-masted wooden merchant cog sailing ship with billowing square sail, crow's nest, and pennant flag",
    "category": "creative",
    "sizeCategory": "medium",
    "recommendedScale": 1.08,
    "cost": {
      "ink": 14,
      "coins": 24,
      "supplies": 6
    },
    "housingSlots": 0,
    "concealsInside": false,
    "visitYield": {
      "ink": 1,
      "coins": 4,
      "supplies": 2
    },
    "summary": "Dependable trading cog linking coastal ports."
  },
  {
    "id": "ship-caravel",
    "name": "Explorer Caravel",
    "group": "sea",
    "subcategory": "Ships",
    "publicRelativePath": "assets/library/sea/ship-caravel.svg",
    "assetPath": "./assets/library/sea/ship-caravel.svg",
    "subject": "sleek two-masted medieval caravel exploration ship with billowing lateen and square sails, rigging, and stern lantern",
    "category": "creative",
    "sizeCategory": "large",
    "recommendedScale": 1.24,
    "cost": {
      "ink": 20,
      "coins": 34,
      "supplies": 8
    },
    "housingSlots": 0,
    "concealsInside": false,
    "visitYield": {
      "ink": 3,
      "coins": 4,
      "supplies": 1
    },
    "summary": "Agile ocean-going caravel charting distant seas."
  },
  {
    "id": "ship-galleon",
    "name": "Royal Galleon",
    "group": "sea",
    "subcategory": "Ships",
    "publicRelativePath": "assets/library/sea/ship-galleon.svg",
    "assetPath": "./assets/library/sea/ship-galleon.svg",
    "subject": "grand three-masted medieval royal galleon sailing ship with tiered stern castle, billowing heraldic sails, rigging, and fluttering banners",
    "category": "creative",
    "sizeCategory": "grand",
    "recommendedScale": 1.5,
    "cost": {
      "ink": 32,
      "coins": 55,
      "supplies": 14
    },
    "housingSlots": 0,
    "concealsInside": false,
    "visitYield": {
      "ink": 4,
      "coins": 7,
      "supplies": 2
    },
    "summary": "Majestic flagship commanding the high seas."
  },
  {
    "id": "ship-longship",
    "name": "Dragon-Prow Longship",
    "group": "sea",
    "subcategory": "Ships",
    "publicRelativePath": "assets/library/sea/ship-longship.svg",
    "assetPath": "./assets/library/sea/ship-longship.svg",
    "subject": "sleek medieval northern wooden longship with carved dragon prow, striped square sail, row of round shields along the gunwale, and oars",
    "category": "creative",
    "sizeCategory": "medium",
    "recommendedScale": 1.18,
    "cost": {
      "ink": 16,
      "coins": 28,
      "supplies": 7
    },
    "housingSlots": 0,
    "concealsInside": false,
    "visitYield": {
      "ink": 2,
      "coins": 4,
      "supplies": 1
    },
    "summary": "Swift northern longship skimming icy coastlines."
  },
  {
    "id": "sea-compass-rose",
    "name": "Nautical Compass Rose",
    "group": "sea",
    "subcategory": "Ocean Lore",
    "publicRelativePath": "assets/library/sea/sea-compass-rose.svg",
    "assetPath": "./assets/library/sea/sea-compass-rose.svg",
    "subject": "ornate antique medieval cartographer sixteen-point nautical compass rose with fleur-de-lis north pointer and delicate concentric rings",
    "category": "creative",
    "sizeCategory": "large",
    "recommendedScale": 1.35,
    "cost": {
      "ink": 10,
      "coins": 10,
      "supplies": 0
    },
    "housingSlots": 0,
    "concealsInside": false,
    "summary": "Classic hand-inked compass rose decorating open oceans."
  },
  {
    "id": "sea-serpent",
    "name": "Illustrated Sea Serpent",
    "group": "sea",
    "subcategory": "Ocean Lore",
    "publicRelativePath": "assets/library/sea/sea-serpent.svg",
    "assetPath": "./assets/library/sea/sea-serpent.svg",
    "subject": "mythical medieval atlas sea serpent coiling gracefully in arched loops above sea waves with finned crest and whiskered snout",
    "category": "creative",
    "sizeCategory": "large",
    "recommendedScale": 1.32,
    "cost": {
      "ink": 14,
      "coins": 16,
      "supplies": 0
    },
    "housingSlots": 0,
    "concealsInside": false,
    "summary": "Legendary cartographer's sea monster for uncharted waters."
  },
  {
    "id": "sea-whale",
    "name": "Great Spouting Whale",
    "group": "sea",
    "subcategory": "Ocean Lore",
    "publicRelativePath": "assets/library/sea/sea-whale.svg",
    "assetPath": "./assets/library/sea/sea-whale.svg",
    "subject": "majestic antique cartographer illustrated great whale breaching gently in waves with a graceful curving water spout",
    "category": "creative",
    "sizeCategory": "medium",
    "recommendedScale": 1.18,
    "cost": {
      "ink": 10,
      "coins": 12,
      "supplies": 0
    },
    "housingSlots": 0,
    "concealsInside": false,
    "summary": "Classic ocean-chart leviathan spouting across the deep."
  },
  {
    "id": "sea-rocks-shoal",
    "name": "Coastal Sea Stacks",
    "group": "sea",
    "subcategory": "Ocean Lore",
    "publicRelativePath": "assets/library/sea/sea-rocks-shoal.svg",
    "assetPath": "./assets/library/sea/sea-rocks-shoal.svg",
    "subject": "jagged pair of weathered rocky coastal sea stack islets surrounded by curling ocean wave foam ripples",
    "category": "creative",
    "sizeCategory": "medium",
    "recommendedScale": 1.05,
    "cost": {
      "ink": 6,
      "coins": 6,
      "supplies": 0
    },
    "housingSlots": 0,
    "concealsInside": false,
    "summary": "Dramatic rocky offshore shoals near harbors and capes."
  },
  {
    "id": "sea-buoy-beacon",
    "name": "Harbor Bell Buoy",
    "group": "sea",
    "subcategory": "Ocean Lore",
    "publicRelativePath": "assets/library/sea/sea-buoy-beacon.svg",
    "assetPath": "./assets/library/sea/sea-buoy-beacon.svg",
    "subject": "bobbing medieval wooden-and-iron floating harbor channel bell buoy with hanging brass bell and small lantern cage on waves",
    "category": "creative",
    "sizeCategory": "small",
    "recommendedScale": 0.72,
    "cost": {
      "ink": 5,
      "coins": 8,
      "supplies": 1
    },
    "housingSlots": 0,
    "concealsInside": false,
    "summary": "Floating bell marker guiding ships into port."
  },
  {
    "id": "ship-pirate-brig",
    "name": "Corsair Brigantine",
    "group": "sea",
    "subcategory": "Ships",
    "publicRelativePath": "assets/library/sea/ship-pirate-brig.svg",
    "assetPath": "./assets/library/sea/ship-pirate-brig.svg",
    "subject": "sleek twin-masted medieval corsair brigantine sailing ship with billowing patched square sails, crow's nest, and fluttering swallowtail pennant",
    "category": "creative",
    "sizeCategory": "large",
    "recommendedScale": 1.34,
    "cost": {
      "ink": 24,
      "coins": 42,
      "supplies": 10
    },
    "housingSlots": 0,
    "concealsInside": false,
    "visitYield": {
      "ink": 2,
      "coins": 6,
      "supplies": 1
    },
    "summary": "Fast privateer brigantine prowling outer waters."
  },
  {
    "id": "ship-fishing-cutter",
    "name": "Coastal Fishing Cutter",
    "group": "sea",
    "subcategory": "Ships",
    "publicRelativePath": "assets/library/sea/ship-fishing-cutter.svg",
    "assetPath": "./assets/library/sea/ship-fishing-cutter.svg",
    "subject": "nimble small single-sail medieval wooden coastal fishing cutter boat with gaff sail, trailing net, and gentle bow waves",
    "category": "creative",
    "sizeCategory": "small",
    "recommendedScale": 0.88,
    "cost": {
      "ink": 8,
      "coins": 14,
      "supplies": 3
    },
    "housingSlots": 0,
    "concealsInside": false,
    "visitYield": {
      "ink": 0,
      "coins": 2,
      "supplies": 3
    },
    "summary": "Dependable inshore fishing vessel supplying harbors."
  },
  {
    "id": "sea-kraken",
    "name": "Colossal Sea Kraken",
    "group": "sea",
    "subcategory": "Ocean Lore",
    "publicRelativePath": "assets/library/sea/sea-kraken.svg",
    "assetPath": "./assets/library/sea/sea-kraken.svg",
    "subject": "mythical antique cartographer giant sea kraken octopus rising dramatically from curling ocean waves with sweeping coiled tentacles",
    "category": "creative",
    "sizeCategory": "grand",
    "recommendedScale": 1.48,
    "cost": {
      "ink": 18,
      "coins": 22,
      "supplies": 0
    },
    "housingSlots": 0,
    "concealsInside": false,
    "summary": "Fearsome ocean-chart leviathan haunting uncharted depths."
  },
  {
    "id": "ship-coastal-ferry",
    "name": "Coastal Passenger Ferry",
    "group": "sea",
    "subcategory": "Ships",
    "publicRelativePath": "assets/library/sea/ship-coastal-ferry.svg",
    "assetPath": "./assets/library/sea/ship-coastal-ferry.svg",
    "subject": "small medieval coastal passenger ferry with broad open deck, single square sail, low rail, and gentle harbor waves",
    "category": "creative",
    "sizeCategory": "medium",
    "recommendedScale": 1,
    "cost": {
      "ink": 11,
      "coins": 17,
      "supplies": 4
    },
    "housingSlots": 0,
    "concealsInside": false,
    "visitYield": {
      "ink": 1,
      "coins": 3,
      "supplies": 1
    },
    "summary": "Short-range ferry linking neighboring coastal settlements."
  },
  {
    "id": "sea-dolphin-pod",
    "name": "Dolphin Pod",
    "group": "sea",
    "subcategory": "Ocean Lore",
    "publicRelativePath": "assets/library/sea/sea-dolphin-pod.svg",
    "assetPath": "./assets/library/sea/sea-dolphin-pod.svg",
    "subject": "small pod of three graceful dolphins leaping in an arc through stylized antique map waves with delicate spray",
    "category": "creative",
    "sizeCategory": "medium",
    "recommendedScale": 1.08,
    "cost": {
      "ink": 8,
      "coins": 9,
      "supplies": 0
    },
    "housingSlots": 0,
    "concealsInside": false,
    "summary": "Playful marine life enlivening calm ocean charts."
  }
];
