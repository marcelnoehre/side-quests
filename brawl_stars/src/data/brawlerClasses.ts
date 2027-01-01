import type { BrawlerClass } from "../lib/selection.ts";

/**
 * Class of each brawler, by brawler id. Kept by hand because the official API has no
 * class field and Brawlify's API blocks scripts. Checked 2027-01-01 against brawlest.com
 * and brawlpro.app. A brawler missing here still counts for "All brawlers" and can be
 * picked in a custom selection, where it is listed under "No class yet".
 */
export const BRAWLER_CLASSES: Readonly<Record<number, BrawlerClass>> = {
  16000000: "damage", // Shelly
  16000001: "damage", // Colt
  16000002: "tank", // Bull
  16000003: "marksman", // Brock
  16000004: "damage", // Rico
  16000005: "damage", // Spike
  16000006: "artillery", // Barley
  16000007: "controller", // Jessie
  16000008: "damage", // Nita
  16000009: "artillery", // Dynamike
  16000010: "tank", // El Primo
  16000011: "assassin", // Mortis
  16000012: "assassin", // Crow
  16000013: "support", // Poco
  16000014: "controller", // Bo
  16000015: "marksman", // Piper
  16000016: "support", // Pam
  16000017: "damage", // Tara
  16000018: "tank", // Darryl
  16000019: "controller", // Penny
  16000020: "tank", // Frank
  16000021: "controller", // Gene
  16000022: "artillery", // Tick
  16000023: "assassin", // Leon
  16000024: "tank", // Rosa
  16000025: "damage", // Carl
  16000026: "tank", // Bibi
  16000027: "damage", // 8-Bit
  16000028: "controller", // Sandy
  16000029: "marksman", // Bea
  16000030: "controller", // Emz
  16000031: "controller", // Mr. P
  16000032: "support", // Max
  16000034: "tank", // Jacky
  16000035: "controller", // Gale
  16000036: "marksman", // Nani
  16000037: "artillery", // Sprout
  16000038: "damage", // Surge
  16000039: "damage", // Colette
  16000040: "controller", // Amber
  16000041: "controller", // Lou
  16000042: "support", // Byron
  16000043: "assassin", // Edgar
  16000044: "support", // Ruffs
  16000045: "assassin", // Stu
  16000046: "marksman", // Belle
  16000047: "controller", // Squeak
  16000048: "artillery", // Grom
  16000049: "assassin", // Buzz
  16000050: "controller", // Griff
  16000051: "tank", // Ash
  16000052: "tank", // Meg
  16000053: "damage", // Lola
  16000054: "assassin", // Fang
  16000056: "damage", // Eve
  16000057: "marksman", // Janet
  16000058: "marksman", // Bonnie
  16000059: "controller", // Otis
  16000060: "assassin", // Sam
  16000061: "support", // Gus
  16000062: "tank", // Buster
  16000063: "damage", // Chester
  16000064: "support", // Gray
  16000065: "marksman", // Mandy
  16000066: "damage", // R-T
  16000067: "controller", // Willow
  16000068: "marksman", // Maisie
  16000069: "tank", // Hank
  16000070: "assassin", // Cordelius
  16000071: "support", // Doug
  16000072: "damage", // Pearl
  16000073: "controller", // Chuck
  16000074: "controller", // Charlie
  16000075: "assassin", // Mico
  16000076: "support", // Kit
  16000077: "artillery", // Larry & Lawrie
  16000078: "assassin", // Melodie
  16000079: "marksman", // Angelo
  16000080: "tank", // Draco
  16000081: "assassin", // Lily
  16000082: "support", // Berry
  16000083: "damage", // Clancy
  16000084: "damage", // Moe
  16000085: "assassin", // Kenji
  16000086: "assassin", // Shade
  16000087: "artillery", // Juju
  16000089: "controller", // Meeple
  16000090: "tank", // Ollie
  16000091: "damage", // Lumi
  16000092: "controller", // Finx
  16000093: "support", // Jae-Yong
  16000094: "assassin", // Kaze
  16000095: "assassin", // Alli
  16000096: "tank", // Trunk
  16000097: "damage", // Mina
  16000098: "controller", // Ziggy
  16000099: "marksman", // Pierce
  16000100: "assassin", // Gigi
  16000101: "support", // Glowy
  16000102: "controller", // Sirius
  16000103: "damage", // Najia
  16000104: "tank", // Damian
  16000105: "assassin", // Starr Nova
  16000106: "tank", // Bolt
  16000107: "assassin", // Nori
  16000108: "support", // Wendy
  16000109: "controller", // Cosmo
  16000110: "damage", // Vince
  16000111: "artillery", // Thunder Frogs
  16000112: "marksman", // Rey
  16000113: "damage", // Ruby
};
