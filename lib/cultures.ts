// Wedding traditions shown in the hero, one pair of hands at a time.
// Bride's hand enters from the left, groom's from the right.
// Attire cues are deliberately small and respectful: sleeve fabric, jewellery, henna, threads.

export type SleeveStyle =
  | "border" // plain silk with a woven / zari border at the cuff
  | "brocade" // silk with repeating motifs
  | "kente" // woven strip-cloth blocks
  | "saekdong" // rainbow-striped sleeve (Korean hanbok)
  | "lace" // bridal lace
  | "satin" // plain bridal satin / silk
  | "suit" // tailored wool with white shirt cuff
  | "tartan" // clan tartan
  | "embroidered" // floral embroidery band
  | "check" // shuka-style check
  | "tapa" // Polynesian bark-cloth geometry
  | "knit" // soft knit cardigan
  | "bare"; // no sleeve — skin forearm

export type Sleeve = { style: SleeveStyle; base: string; accent?: string; accent2?: string; accent3?: string };

export type Accessory =
  | { kind: "bangles"; colors: string[]; metal?: boolean }
  | { kind: "ring"; finger: "ring" | "index"; color: string; stone?: string }
  | { kind: "thread"; color: string }
  | { kind: "beads"; colors: string[]; rows?: number }
  | { kind: "kara" }
  | { kind: "cufflink"; color: string };

export type HandLook = {
  skin: string;
  sleeve: Sleeve;
  henna?: number; // 0..1
  hennaStyle?: "mandala" | "geometric";
  nail?: string; // polish colour; omitted = natural
  accessories?: Accessory[];
};

export type Culture = {
  id: string;
  place: string;
  tradition: string;
  ritual: string;
  tint: string; // soft background tint while this pair is on screen
  bride: HandLook;
  groom: HandLook;
};

const GOLD = "#D4AF37";

export const cultures: Culture[] = [
  {
    id: "india-hindu",
    place: "India",
    tradition: "Hindu",
    ritual: "Saptapadi — seven steps around the sacred fire",
    tint: "#FFE1C7",
    bride: {
      skin: "#C68863",
      sleeve: { style: "border", base: "#A3122A", accent: GOLD, accent2: "#E9C46A" },
      henna: 1,
      hennaStyle: "mandala",
      nail: "#8E0F1E",
      accessories: [
        { kind: "bangles", colors: ["#B3122E", "#F4E7D3", "#B3122E", GOLD, "#B3122E", "#F4E7D3"] },
        { kind: "ring", finger: "ring", color: GOLD, stone: "#C0182F" },
      ],
    },
    groom: {
      skin: "#A86F4C",
      sleeve: { style: "brocade", base: "#F1E4C8", accent: "#C9A24E" },
      accessories: [{ kind: "thread", color: "#C8102E" }],
    },
  },
  {
    id: "china",
    place: "China",
    tradition: "Han Chinese",
    ritual: "The tea ceremony, under the double-happiness sign",
    tint: "#FBD5CF",
    bride: {
      skin: "#F0C8A0",
      sleeve: { style: "brocade", base: "#C0172B", accent: "#E7B94C" },
      nail: "#B3122E",
      accessories: [{ kind: "bangles", colors: ["#5FA77F"], metal: false }, { kind: "ring", finger: "ring", color: GOLD }],
    },
    groom: { skin: "#E7BC92", sleeve: { style: "brocade", base: "#5B1420", accent: "#D8B25A" } },
  },
  {
    id: "nigeria-yoruba",
    place: "Nigeria",
    tradition: "Yoruba",
    ritual: "Aso-oke, coral beads and a family blessing",
    tint: "#FFDCC0",
    bride: {
      skin: "#6B3F26",
      sleeve: { style: "brocade", base: "#E4805E", accent: "#F2D27A" },
      nail: "#C1442E",
      accessories: [{ kind: "beads", colors: ["#D9442B", "#E0603F", "#C9381F"], rows: 3 }],
    },
    groom: {
      skin: "#5C3520",
      sleeve: { style: "brocade", base: "#6E2338", accent: "#E2BF6B" },
      accessories: [{ kind: "beads", colors: ["#D9442B", "#C9381F"], rows: 2 }],
    },
  },
  {
    id: "australia",
    place: "Australia",
    tradition: "Coastal",
    ritual: "Barefoot vows at golden hour",
    tint: "#DDEFE4",
    bride: {
      skin: "#F2C9A8",
      sleeve: { style: "lace", base: "#FBF6EE" },
      nail: "#E8B4B0",
      accessories: [{ kind: "ring", finger: "ring", color: "#E5E4E2", stone: "#F7F7FF" }],
    },
    groom: { skin: "#D9A47E", sleeve: { style: "suit", base: "#2E4A62", accent: "#F7F5F0" } },
  },
  {
    id: "ghana",
    place: "Ghana",
    tradition: "Akan",
    ritual: "Kente woven for the day, and the knocking",
    tint: "#FBE6B8",
    bride: {
      skin: "#7A4A2E",
      sleeve: { style: "kente", base: "#E3A91B", accent: "#1F7A3C", accent2: "#B5121B", accent3: "#14213D" },
      nail: "#E3A91B",
      accessories: [{ kind: "bangles", colors: [GOLD, GOLD, GOLD], metal: true }],
    },
    groom: { skin: "#6A3E25", sleeve: { style: "kente", base: "#E3A91B", accent: "#14213D", accent2: "#1F7A3C", accent3: "#B5121B" } },
  },
  {
    id: "japan",
    place: "Japan",
    tradition: "Shinto",
    ritual: "San-san-kudo — three sips of sake, three times",
    tint: "#F5EAF0",
    bride: { skin: "#F3D1B5", sleeve: { style: "brocade", base: "#FBF9F4", accent: "#ECE6DA" }, nail: "#F2D4D0" },
    groom: { skin: "#EAC5A4", sleeve: { style: "satin", base: "#1C1C22", accent: "#F4F1EA" } },
  },
  {
    id: "usa",
    place: "United States",
    tradition: "Contemporary",
    ritual: "Something old, something new, something borrowed, something blue",
    tint: "#E3E6F4",
    bride: {
      skin: "#F5D0B0",
      sleeve: { style: "satin", base: "#FAF4EA" },
      nail: "#F0C8C8",
      accessories: [{ kind: "ring", finger: "ring", color: "#E5E4E2", stone: "#FFFFFF" }],
    },
    groom: {
      skin: "#8D5524",
      sleeve: { style: "suit", base: "#121216", accent: "#FFFFFF" },
      accessories: [{ kind: "cufflink", color: "#C9CED6" }, { kind: "ring", finger: "ring", color: GOLD }],
    },
  },
  {
    id: "korea",
    place: "South Korea",
    tradition: "Pyebaek",
    ritual: "Dates and chestnuts tossed for blessings",
    tint: "#F0E2F5",
    bride: {
      skin: "#F1CBA6",
      sleeve: { style: "saekdong", base: "#2D5DA8", accent: "#D7263D", accent2: "#F4D35E", accent3: "#3FA34D" },
      nail: "#E9A0A6",
    },
    groom: { skin: "#E6BD96", sleeve: { style: "border", base: "#3A3C8C", accent: GOLD, accent2: "#E9C46A" } },
  },
  {
    id: "mexico",
    place: "Mexico",
    tradition: "Catholic",
    ritual: "El lazo — a cord of unity looped around the couple",
    tint: "#FFE0D2",
    bride: {
      skin: "#C99470",
      sleeve: { style: "embroidered", base: "#FBF7F0", accent: "#E4572E", accent2: "#29A0B1", accent3: "#F2B134" },
      nail: "#D1495B",
    },
    groom: { skin: "#B5835E", sleeve: { style: "satin", base: "#F6F1E7" }, accessories: [{ kind: "ring", finger: "ring", color: GOLD }] },
  },
  {
    id: "scotland",
    place: "Scotland",
    tradition: "Celtic",
    ritual: "Handfasting with the clan tartan",
    tint: "#DCE8E2",
    bride: {
      skin: "#F7D7C4",
      sleeve: { style: "lace", base: "#FAF6EF" },
      accessories: [{ kind: "thread", color: "#1E4D3A" }, { kind: "ring", finger: "ring", color: GOLD }],
    },
    groom: { skin: "#F1CCB3", sleeve: { style: "tartan", base: "#1E4D3A", accent: "#14213D", accent2: "#B5121B" } },
  },
  {
    id: "jewish",
    place: "Israel",
    tradition: "Jewish",
    ritual: "Under the chuppah — and the breaking of the glass",
    tint: "#E6ECF7",
    bride: {
      skin: "#EFC7A5",
      sleeve: { style: "lace", base: "#FBF8F2" },
      accessories: [{ kind: "ring", finger: "index", color: GOLD }],
    },
    groom: { skin: "#E2B892", sleeve: { style: "satin", base: "#F7F5EF" } },
  },
  {
    id: "pakistan",
    place: "Pakistan",
    tradition: "Muslim · Nikah",
    ritual: "Mehndi night, then the nikah's three-fold 'qubool'",
    tint: "#E2F0E1",
    bride: {
      skin: "#C8906A",
      sleeve: { style: "border", base: "#7D1128", accent: GOLD, accent2: "#2F6B3B" },
      henna: 1,
      hennaStyle: "mandala",
      nail: "#7D1128",
      accessories: [{ kind: "bangles", colors: [GOLD, "#2F6B3B", GOLD, "#7D1128", GOLD], metal: true }],
    },
    groom: { skin: "#B07A55", sleeve: { style: "brocade", base: "#EFE3C9", accent: "#BFA05A" } },
  },
  {
    id: "ethiopia",
    place: "Ethiopia",
    tradition: "Orthodox",
    ritual: "Habesha kemis with hand-woven tibeb borders",
    tint: "#F6EFD9",
    bride: {
      skin: "#6E4630",
      sleeve: { style: "embroidered", base: "#FBF8F0", accent: "#C8A13A", accent2: "#1F7A3C", accent3: "#B5121B" },
      accessories: [{ kind: "bangles", colors: [GOLD, GOLD], metal: true }],
    },
    groom: { skin: "#643E2A", sleeve: { style: "border", base: "#FBF8F0", accent: "#C8A13A", accent2: "#1F7A3C" } },
  },
  {
    id: "morocco",
    place: "Morocco",
    tradition: "Amazigh & Arab",
    ritual: "Henna night, then the bride carried in the amariya",
    tint: "#DDEEE6",
    bride: {
      skin: "#C99E78",
      sleeve: { style: "brocade", base: "#0F6B5C", accent: "#E2BF6B" },
      henna: 0.9,
      hennaStyle: "geometric",
      accessories: [{ kind: "bangles", colors: [GOLD, GOLD, GOLD, GOLD], metal: true }],
    },
    groom: { skin: "#B98B66", sleeve: { style: "satin", base: "#F8F5EE" } },
  },
  {
    id: "zulu",
    place: "South Africa",
    tradition: "Zulu",
    ritual: "Umabo — gifts, dance and beadwork",
    tint: "#FDE3CF",
    bride: {
      skin: "#4E2E1E",
      sleeve: { style: "bare", base: "#4E2E1E" },
      accessories: [{ kind: "beads", colors: ["#F7F7F7", "#D7263D", "#1E3A8A", "#F4D35E", "#2A9D8F"], rows: 4 }],
    },
    groom: {
      skin: "#4A2B1C",
      sleeve: { style: "bare", base: "#4A2B1C" },
      accessories: [{ kind: "beads", colors: ["#F7F7F7", "#D7263D", "#111111"], rows: 3 }],
    },
  },
  {
    id: "kerala",
    place: "Kerala, India",
    tradition: "Hindu",
    ritual: "Kasavu, jasmine and the tying of the thali",
    tint: "#FFF1D6",
    bride: {
      skin: "#B57A55",
      sleeve: { style: "border", base: "#F6EEDC", accent: "#C99A2E", accent2: "#C99A2E" },
      henna: 0.6,
      hennaStyle: "mandala",
      accessories: [{ kind: "bangles", colors: [GOLD, GOLD, GOLD, GOLD, GOLD], metal: true }],
    },
    groom: { skin: "#A86E4A", sleeve: { style: "border", base: "#F6EEDC", accent: "#C99A2E" } },
  },
  {
    id: "philippines",
    place: "Philippines",
    tradition: "Catholic",
    ritual: "The veil and the cord — yugal — draped over the couple",
    tint: "#FBEBDD",
    bride: { skin: "#D7A27C", sleeve: { style: "lace", base: "#FBF7EF" }, nail: "#E7A3A9" },
    groom: { skin: "#C9946E", sleeve: { style: "embroidered", base: "#F3EAD7", accent: "#E5D8BC", accent2: "#E5D8BC" } },
  },
  {
    id: "kenya-maasai",
    place: "Kenya",
    tradition: "Maasai",
    ritual: "Beaded collars, and a blessing of milk",
    tint: "#FCDCD2",
    bride: {
      skin: "#3F2519",
      sleeve: { style: "check", base: "#B5121B", accent: "#14213D" },
      accessories: [{ kind: "beads", colors: ["#D7263D", "#F7F7F7", "#1E3A8A", "#F4A300", "#2A9D8F"], rows: 5 }],
    },
    groom: {
      skin: "#3A2216",
      sleeve: { style: "check", base: "#C1121F", accent: "#2B2D42" },
      accessories: [{ kind: "beads", colors: ["#F7F7F7", "#D7263D"], rows: 2 }],
    },
  },
  {
    id: "vietnam",
    place: "Vietnam",
    tradition: "Lễ Ăn Hỏi",
    ritual: "Áo dài, betel leaves and the procession of gifts",
    tint: "#FFE0DC",
    bride: {
      skin: "#EFC9A3",
      sleeve: { style: "brocade", base: "#C1121F", accent: "#F2C14E" },
      nail: "#C1121F",
      accessories: [{ kind: "bangles", colors: [GOLD], metal: true }],
    },
    groom: { skin: "#E5BC94", sleeve: { style: "brocade", base: "#1D4E89", accent: "#F2C14E" } },
  },
  {
    id: "sikh",
    place: "Punjab",
    tradition: "Sikh · Anand Karaj",
    ritual: "Four laavan around the Guru Granth Sahib",
    tint: "#FFE3D3",
    bride: {
      skin: "#C9926C",
      sleeve: { style: "border", base: "#D6336C", accent: GOLD, accent2: "#E9C46A" },
      henna: 1,
      hennaStyle: "mandala",
      nail: "#B3122E",
      accessories: [{ kind: "bangles", colors: ["#B3122E", "#F4E7D3", "#B3122E", "#F4E7D3", "#B3122E", "#F4E7D3", "#B3122E"] }],
    },
    groom: { skin: "#BB8661", sleeve: { style: "brocade", base: "#F2E6CC", accent: "#C9A24E" }, accessories: [{ kind: "kara" }] },
  },
  {
    id: "thailand",
    place: "Thailand",
    tradition: "Buddhist",
    ritual: "Rod nam sang — blessing water poured over joined hands",
    tint: "#FFF0D2",
    bride: {
      skin: "#D9A983",
      sleeve: { style: "brocade", base: "#E9D29B", accent: "#B88A2E" },
      accessories: [{ kind: "thread", color: "#FFFFFF" }, { kind: "bangles", colors: [GOLD], metal: true }],
    },
    groom: { skin: "#C99872", sleeve: { style: "satin", base: "#F3E8D0" }, accessories: [{ kind: "thread", color: "#FFFFFF" }] },
  },
  {
    id: "greece",
    place: "Greece",
    tradition: "Orthodox",
    ritual: "Stefana — two crowns joined by a single ribbon",
    tint: "#E2ECF6",
    bride: {
      skin: "#EAC09C",
      sleeve: { style: "satin", base: "#FBF8F2" },
      accessories: [{ kind: "ring", finger: "ring", color: GOLD }],
    },
    groom: { skin: "#E0B28C", sleeve: { style: "suit", base: "#3B3F46", accent: "#FFFFFF" }, accessories: [{ kind: "ring", finger: "ring", color: GOLD }] },
  },
  {
    id: "samoa",
    place: "Samoa",
    tradition: "Polynesian",
    ritual: "Siapo cloth, flower garlands and the 'ava ceremony",
    tint: "#E0F1EC",
    bride: {
      skin: "#A5714E",
      sleeve: { style: "tapa", base: "#E8D2B0", accent: "#5A3A22" },
      accessories: [{ kind: "beads", colors: ["#FFFFFF", "#F6E7C8"], rows: 1 }],
    },
    groom: { skin: "#996645", sleeve: { style: "tapa", base: "#DFC7A2", accent: "#4A2F1B" } },
  },
  {
    id: "ireland",
    place: "Ireland",
    tradition: "Celtic",
    ritual: "The Claddagh ring — love, loyalty, friendship",
    tint: "#DDEFE3",
    bride: {
      skin: "#F9DCC8",
      sleeve: { style: "lace", base: "#FBF7F0" },
      nail: "#EEC7C1",
      accessories: [{ kind: "ring", finger: "ring", color: GOLD, stone: "#2E8B57" }],
    },
    groom: { skin: "#F2CDB4", sleeve: { style: "suit", base: "#6B6E73", accent: "#FFFFFF" } },
  },
  {
    id: "renewal",
    place: "Anywhere",
    tradition: "Golden anniversary",
    ritual: "Fifty years on, still choosing each other",
    tint: "#EDE4F5",
    bride: {
      skin: "#E6BFA2",
      sleeve: { style: "knit", base: "#CDB8E0" },
      accessories: [{ kind: "ring", finger: "ring", color: GOLD }, { kind: "ring", finger: "ring", color: "#E5E4E2" }],
    },
    groom: {
      skin: "#7A4B2C",
      sleeve: { style: "knit", base: "#8C7B6B" },
      accessories: [{ kind: "ring", finger: "ring", color: GOLD }],
    },
  },
];

/** The pair that finally meets: white gown and black suit, matching the couple on the aisle. */
export const finalPair: Culture = {
  id: "yours",
  place: "Your story",
  tradition: "Every tradition",
  ritual: "One promise.",
  tint: "#FBEFE6",
  bride: {
    skin: "#C9906A",
    sleeve: { style: "lace", base: "#FFFDF8" },
    nail: "#E9B9B3",
    accessories: [{ kind: "ring", finger: "ring", color: "#E5E4E2", stone: "#FFFFFF" }],
  },
  groom: {
    skin: "#A26B47",
    sleeve: { style: "suit", base: "#111115", accent: "#FFFFFF" },
    accessories: [{ kind: "cufflink", color: "#D9D9DE" }],
  },
};

export const allPairs = [...cultures, finalPair];
