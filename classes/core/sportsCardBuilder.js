const core = require("./cache");

/**
 * Shared between the Apple TV integration (a matchup confirmed from a Now Playing title) and
 * the manually-pinned sports game feature (a matchup looked up directly by ESPN event id) —
 * same card shape either way, just a different path to finding the matchup object (see
 * liveSportsLookup.js).
 */
function ordinal(n) {
  const v = n % 100;
  if (v >= 11 && v <= 13) return n + "th";
  switch (n % 10) {
    case 1: return n + "st";
    case 2: return n + "nd";
    case 3: return n + "rd";
    default: return n + "th";
  }
}

/** Populates a MediaCard's sports* fields from a "matchup" object (see liveSportsLookup.js). */
function applySportsFields(medCard, matchup) {
  medCard.mediaType = "sports";
  medCard.title = matchup.away.shortDisplayName + " at " + matchup.home.shortDisplayName;
  medCard.sportsLeague = matchup.league;
  medCard.sportsAwayName = matchup.away.shortDisplayName || matchup.away.displayName;
  medCard.sportsAwayColor = matchup.away.color || "#333333";
  medCard.sportsHomeName = matchup.home.shortDisplayName || matchup.home.displayName;
  medCard.sportsHomeColor = matchup.home.color || "#333333";
  medCard.sportsIsLive = !!matchup.isLive;
  // Only a live-scoreboard match carries a real score/game state — a replay match
  // (isLive false) has neither, so the card just keeps showing "VS".
  medCard.sportsGameStarted = matchup.isLive && matchup.gameState !== "pre";
  medCard.sportsGameFinal = matchup.gameState === "post";
  medCard.sportsAwayScore = matchup.isLive ? String(matchup.away.score || "0") : "";
  medCard.sportsHomeScore = matchup.isLive ? String(matchup.home.score || "0") : "";
  // Inning/outs are baseball-specific — other sports have their own equivalents
  // (quarter/period, etc.) that aren't wired up yet, so this only fires for MLB.
  if (matchup.isLive && medCard.sportsGameStarted && matchup.league === "mlb") {
    medCard.sportsInningHalf = matchup.inningHalf || "top";
    medCard.sportsInningOrdinal = matchup.inningNumber != null ? ordinal(matchup.inningNumber) : "";
    // Bases/outs are meaningless once the game's over (they'd otherwise stay frozen at
    // whatever the last play was) — only carry them while truly in progress.
    if (!medCard.sportsGameFinal) {
      medCard.sportsOuts = matchup.outs != null ? matchup.outs : null;
      medCard.sportsOnFirst = !!matchup.onFirst;
      medCard.sportsOnSecond = !!matchup.onSecond;
      medCard.sportsOnThird = !!matchup.onThird;
    }
  }
  // Distinctive value (no other content uses it) so the client's Resize() can
  // recognize a sports card and switch to the wide two-logo layout, the same way
  // ar === 1 already signals square album art.
  medCard.posterAR = 0.5;
}

/**
 * Downloads/caches both teams' logos so the sports matchup card has local, stable image URLs.
 * filePrefix distinguishes callers' cache files from each other (e.g. per Apple TV device, or a
 * fixed prefix for the single manually-pinned game) without them colliding.
 */
async function cacheSportsLogos(medCard, matchup, filePrefix) {
  const safeAway = String(matchup.away.abbreviation || matchup.away.shortDisplayName || "away")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-");
  const safeHome = String(matchup.home.abbreviation || matchup.home.shortDisplayName || "home")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-");
  const awayFile = `${filePrefix}-${matchup.league}-${safeAway}.png`;
  const homeFile = `${filePrefix}-${matchup.league}-${safeHome}.png`;
  try {
    if (matchup.away.logo) {
      await core.CacheImage(matchup.away.logo, awayFile);
      medCard.sportsAwayLogo = "/imagecache/" + awayFile;
    }
    if (matchup.home.logo) {
      await core.CacheImage(matchup.home.logo, homeFile);
      medCard.sportsHomeLogo = "/imagecache/" + homeFile;
    }
  } catch (e) {
    /* card still renders with team names/colors even without logos */
  }
}

module.exports = { applySportsFields, cacheSportsLogos, ordinal };
