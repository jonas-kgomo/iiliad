import type { TravelLocation } from "@/lib/wonderful/types";

export interface Destination {
  slug: string;
  name: string;
  /** Airport/location code used by the travel API */
  code: string;
  region: string;
  tagline: string;
  description: string;
  image: string;
  imageAlt: string;
  gallery: string[];
  /** e.g. "2h 05m from JNB" */
  fromJnb: string;
  bestTime: string;
  interests: string[];
  highlights: { title: string; blurb: string; image: string }[];
  lat: number;
  lng: number;
}

export const DESTINATIONS: Destination[] = [
  {
    slug: "cape-town",
    name: "Cape Town",
    code: "CPT",
    region: "Western Cape",
    tagline: "Mountain, ocean and the Mother City",
    description:
      "Wine valleys, Table Mountain and the Atlantic seaboard — Cape Town packs mountains, beaches and a world-class food scene into one compact city.",
    image: "/images/capetown-camps.jpg",
    imageAlt: "Camps Bay beach below the Twelve Apostles, Cape Town",
    gallery: ["/images/capetown-tablemtn.jpg", "/images/capetown-bokaap.jpg", "/images/capetown-va.jpg", "/images/capetown-lionshead.jpg"],
    fromJnb: "2h 05m from JNB",
    bestTime: "Nov – Mar",
    interests: ["beach", "food & wine", "hiking", "culture"],
    highlights: [
      { title: "Table Mountain", blurb: "Cable car or hike to the flat-topped icon.", image: "/images/capetown-tablemtn.jpg" },
      { title: "Bo-Kaap", blurb: "Cobbled streets and candy-coloured houses.", image: "/images/capetown-bokaap.jpg" },
      { title: "V&A Waterfront", blurb: "Harbour dining with the mountain behind.", image: "/images/capetown-va.jpg" },
    ],
    lat: -33.9249,
    lng: 18.4241,
  },
  {
    slug: "durban",
    name: "Durban",
    code: "DUR",
    region: "KwaZulu-Natal",
    tagline: "Warm Indian Ocean, Golden Mile energy",
    description:
      "Subtropical weather year-round, a promenade that runs for miles, and the best curry in the country. Durban is easy, warm and joyful.",
    image: "/images/durban-beach.jpg",
    imageAlt: "Aerial view of the Durban beachfront and the Golden Mile",
    gallery: ["/images/durban-golden.jpg", "/images/durban-stadium.jpg"],
    fromJnb: "1h 15m from JNB",
    bestTime: "Apr – Sep",
    interests: ["beach", "family", "food & wine", "adventure"],
    highlights: [
      { title: "Golden Mile", blurb: "Six kilometres of sand and surf.", image: "/images/durban-golden.jpg" },
      { title: "Moses Mabhida Stadium", blurb: "Ride the SkyCar to the top of the arch.", image: "/images/durban-stadium.jpg" },
    ],
    lat: -29.8587,
    lng: 31.0218,
  },
  {
    slug: "johannesburg",
    name: "Johannesburg",
    code: "JNB",
    region: "Gauteng",
    tagline: "Art, history and a skyline at golden hour",
    description:
      "Africa's city of gold: street art in Maboneng, living history in Soweto and some of the best restaurants on the continent.",
    image: "/images/jhb-night.jpg",
    imageAlt: "Johannesburg skyline and Hillbrow Tower at sunset",
    gallery: ["/images/jhb-skyline.jpg", "/images/jhb-maboneng.jpg"],
    fromJnb: "Home base",
    bestTime: "Apr – Oct",
    interests: ["culture", "nightlife", "food & wine"],
    highlights: [
      { title: "Maboneng", blurb: "Galleries, rooftops and weekend markets.", image: "/images/jhb-maboneng.jpg" },
      { title: "City skyline", blurb: "Hillbrow Tower at golden hour.", image: "/images/jhb-night.jpg" },
    ],
    lat: -26.2041,
    lng: 28.0473,
  },
  {
    slug: "kruger",
    name: "Kruger National Park",
    code: "MQP",
    region: "Mpumalanga & Limpopo",
    tagline: "The Big Five, at dawn",
    description:
      "Two million hectares of bushveld. Self-drive or stay at a private lodge — either way you'll meet elephants before breakfast.",
    image: "/images/kruger-elephant2.jpg",
    imageAlt: "An elephant in Kruger National Park",
    gallery: ["/images/kruger-lion2.jpg", "/images/kruger-elephant.jpg", "/images/kruger-lion.jpg"],
    fromJnb: "1h 05m from JNB",
    bestTime: "May – Sep",
    interests: ["safari", "relaxation", "family"],
    highlights: [
      { title: "Dawn game drive", blurb: "Lions on the move in cool morning light.", image: "/images/kruger-lion2.jpg" },
      { title: "Elephant herds", blurb: "Sabie and Letaba rivers are the best spots.", image: "/images/kruger-elephant.jpg" },
    ],
    lat: -25.3167,
    lng: 31.1167,
  },
  {
    slug: "garden-route",
    name: "Garden Route",
    code: "GRJ",
    region: "Western & Eastern Cape",
    tagline: "Lagoons, forests and the world's highest bridge bungy",
    description:
      "Fly into George and drive the N2 past Wilderness, Knysna, Plettenberg Bay and Tsitsikamma — coast and forest side by side.",
    image: "/images/garden-bloukrans.jpg",
    imageAlt: "Bloukrans Bridge on the Garden Route",
    gallery: ["/images/garden-knysna.jpg", "/images/garden-lagoon.jpg", "/images/garden-wilderness.jpg", "/images/garden-canoe.jpg"],
    fromJnb: "1h 45m from JNB",
    bestTime: "Oct – Apr",
    interests: ["adventure", "hiking", "beach", "relaxation"],
    highlights: [
      { title: "Knysna Heads", blurb: "Where the lagoon meets the Indian Ocean.", image: "/images/garden-knysna.jpg" },
      { title: "Wilderness beach", blurb: "Long empty sand and lagoon walks.", image: "/images/garden-wilderness.jpg" },
      { title: "Bloukrans Bridge", blurb: "216 metres of arch above the gorge.", image: "/images/garden-bloukrans.jpg" },
    ],
    lat: -34.0366,
    lng: 22.4617,
  },
];

export function getDestination(slugOrCode: string | undefined): Destination | undefined {
  if (!slugOrCode) return undefined;
  const k = slugOrCode.toLowerCase();
  return DESTINATIONS.find((d) => d.slug === k || d.code.toLowerCase() === k);
}

/** Airports & cities the travel API knows about (mock catalogue; real lookups come from lookup_locations). */
export const LOCATIONS: TravelLocation[] = [
  { code: "JNB", name: "O.R. Tambo International", city: "Johannesburg", province: "Gauteng", kind: "airport", lat: -26.1392, lng: 28.246 },
  { code: "CPT", name: "Cape Town International", city: "Cape Town", province: "Western Cape", kind: "airport", lat: -33.9715, lng: 18.6021 },
  { code: "DUR", name: "King Shaka International", city: "Durban", province: "KwaZulu-Natal", kind: "airport", lat: -29.6144, lng: 31.1197 },
  { code: "MQP", name: "Kruger Mpumalanga International", city: "Kruger National Park (Nelspruit)", province: "Mpumalanga", kind: "airport", lat: -25.3832, lng: 31.1056 },
  { code: "GRJ", name: "George Airport", city: "Garden Route (George)", province: "Western Cape", kind: "airport", lat: -34.0056, lng: 22.3789 },
  { code: "PLZ", name: "Chief Dawid Stuurman International", city: "Gqeberha", province: "Eastern Cape", kind: "airport", lat: -33.9849, lng: 25.6173 },
];

export function getLocation(code: string | undefined): TravelLocation | undefined {
  if (!code) return undefined;
  return LOCATIONS.find((l) => l.code === code.toUpperCase());
}

export function cityName(code: string | undefined): string {
  if (!code) return "—";
  const d = getDestination(code);
  if (d) return d.name;
  return getLocation(code)?.city ?? code;
}

export const IMAGES = {
  hero: "/images/capetown-hero.jpg",
  capeTown: "/images/capetown-camps.jpg",
  tableMountain: "/images/capetown-tablemtn.jpg",
  bokaap: "/images/capetown-bokaap.jpg",
  va: "/images/capetown-va.jpg",
  lionsHead: "/images/capetown-lionshead.jpg",
  durban: "/images/durban-beach.jpg",
  durbanGolden: "/images/durban-golden.jpg",
  stadium: "/images/durban-stadium.jpg",
  jhb: "/images/jhb-night.jpg",
  jhbSkyline: "/images/jhb-skyline.jpg",
  maboneng: "/images/jhb-maboneng.jpg",
  krugerLion: "/images/kruger-lion2.jpg",
  krugerElephant: "/images/kruger-elephant2.jpg",
  krugerElephant2: "/images/kruger-elephant.jpg",
  krugerLion2: "/images/kruger-lion.jpg",
  knysna: "/images/garden-knysna.jpg",
  lagoon: "/images/garden-lagoon.jpg",
  bloukrans: "/images/garden-bloukrans.jpg",
  wilderness: "/images/garden-wilderness.jpg",
  canoe: "/images/garden-canoe.jpg",
} as const;
