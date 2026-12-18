import React, { useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import ReplyIcon from "@mui/icons-material/Reply";
import CloseIcon from "@mui/icons-material/Close";
import StyleIcon from "@mui/icons-material/Style";
import useMediaQuery from "@mui/material/useMediaQuery";
import wallpaper3 from "../../src/assets/wallpapers/3.png";
import {
  allCards, set17, set16, set15, set14, setUMA2, set13, set12, setSEA, set11,
  setVG, set10, set9, set8, setIDOL, setIDOL2, set7, set6, set5, set4, set3,
  setUMA, set2, set1, forest, sword, rune, dragon, abyss, haven, neutral,
} from "../decks/AllCards";
import {
  allCardsEvo, set17Evo, set16Evo, set15Evo, set14Evo, setUMA2Evo, set13Evo,
  set12Evo, set11Evo, setVGEvo, set10Evo, set9Evo, set8Evo, setIDOLEvo,
  setIDOL2Evo, set7Evo, set6Evo, set5Evo, set4Evo, set3Evo, setUMAEvo, set2Evo,
  set1Evo, forestEvo, swordEvo, runeEvo, dragonEvo, abyssEvo, havenEvo, neutralEvo,
} from "../decks/AllCardsEvo";
import { useDispatch, useSelector } from "react-redux";
import { createDeck, deleteDeck, selectDecks } from "../redux/DeckSlice";
import { useAuth, discordName } from "../auth/AuthProvider";
import { ensureShare, updateShare, shareUrl } from "../lib/shares";
import { renderDeckShareImage } from "../lib/deckImage";
import { useNavigate, useLocation } from "react-router-dom";
import {
  Button, TextField, Dialog, DialogActions, DialogContent, DialogContentText,
  DialogTitle, Snackbar, SnackbarContent, IconButton, CircularProgress, Divider,
} from "@mui/material";
import { matchesFilters, hasActiveFilters, getCost, getDetails, sameNameCards, cardClass } from "../decks/cardDetails";
import { allTokens } from "../decks/AllTokens";
import { getCardNoFromName } from "../decks/getCards";
import { doubleEvoOtherSide, isDoubleEvo } from "../decks/doubleEvo";
import cardPrintings from "../decks/cardPrintings.json";
import jpCardMap from "../decks/jpCardMap.json";
import FilterBar from "../components/deckbuilder/FilterBar";
import CardGrid from "../components/deckbuilder/CardGrid";
import CardInspector from "../components/deckbuilder/CardInspector";
import DeckPanel from "../components/deckbuilder/DeckPanel";
import { COLORS, FONT, SET_CODE_ORDER, SET_CODE_LABELS, CLASS_LABELS } from "../components/deckbuilder/theme";
import { SERVER_URL } from "../sockets";

const CARD_PAGE_SIZE = 60;

// Non-deckable entries that exist as cards in the data but should never appear
// in the deck-builder pool (game-mechanic markers).
const HIDDEN_NAMES = new Set(["Evolution Point", "Super-Evolution Point"]);

// Sets that exist in the card data but should not appear in the deck builder.
const HIDDEN_SETS = new Set(["BSF2024", "BSF2025"]);

// Evolve-deck cards exempt from the normal 3-copy cap: their own text lets you
// run up to a full evolve deck of them (e.g. Carrot: "You can put up to 10 of
// this card into your evolve deck."). Only the 10-card evolve deck size limits
// how many of these you can add.
const UNLIMITED_EVO = new Set(["Carrot", "Drive Point"]);

// Card number (e.g. "BP05-P25EN") -> card name, for translating an external
// decklist (bushiroad decklog) into the names the builder works with. Built
// once from the static printings data. First printing wins for a given number.
// decklog reports each card by its printing's number. The EN site uses our exact
// numbers ("BP20-067EN"); the JP site drops the "EN" suffix ("BP20-067").
//
// JP and EN numbering DIVERGE in some sets, so stripping "EN" isn't enough:
// the EN release inserted extra cards into BP02/03/06/09/16 (shifting every
// later number), renumbered most PR promos, and re-skinned JP collab cards as
// new EN cards. jpCardMap.json (generated from the official JP cardlist) maps
// each JP number to the local printing that really is that card; the strip-EN
// key remains only as a fallback for future sets the map doesn't know yet.
const PRINTING_BY_DECKLOG_NO = (() => {
  const m = {};
  for (const p of cardPrintings) {
    if (p.cardNo && !(p.cardNo in m)) m[p.cardNo] = p;
  }
  for (const jpNo in jpCardMap) {
    const p = m[jpCardMap[jpNo]];
    if (p && !(jpNo in m)) m[jpNo] = p;
  }
  for (const p of cardPrintings) {
    if (!p.cardNo) continue;
    const jp = p.cardNo.replace(/EN$/, "");
    if (!(jp in m)) m[jp] = p;
  }
  return m;
})();

// Reverse of CLASS_LABELS: decklog reports a deck's class as a display label
// (e.g. "Dragoncraft"); map it back to our internal class key (e.g. "dragon").
const CLASS_KEY_BY_LABEL = (() => {
  const m = {};
  for (const k in CLASS_LABELS) m[CLASS_LABELS[k]] = k;
  return m;
})();

// Pull a decklog share code out of a pasted code or full URL. Works for both the
// English (decklog-en.bushiroad.com) and Japanese (decklog.bushiroad.com) sites,
// e.g. https://decklog.bushiroad.com/view/4UUZP -> "4UUZP".
const extractDecklogCode = (raw) => {
  const s = String(raw || "").trim();
  const fromUrl = s.match(/\/view\/([A-Za-z0-9]+)/);
  if (fromUrl) return fromUrl[1].toUpperCase();
  const bare = s.match(/^[A-Za-z0-9]+$/);
  return bare ? s.toUpperCase() : "";
};

// Which decklog site a pasted URL points at, so the proxy queries it first.
// A bare code returns null — the server then tries EN, then JP.
const detectDecklogSite = (raw) => {
  const s = String(raw || "");
  if (/decklog-en\.bushiroad\.com/i.test(s)) return "en";
  if (/decklog\.bushiroad\.com/i.test(s)) return "jp";
  return null;
};

// decklog's JP site reports a deck's class in Japanese; map those to our keys
// (the EN site uses the English labels handled by CLASS_KEY_BY_LABEL).
const DECKLOG_JP_CLASS = {
  エルフ: "forest",
  ロイヤル: "sword",
  ウィッチ: "rune",
  ドラゴン: "dragon",
  ナイトメア: "abyss",
  ネクロマンサー: "abyss",
  ビショップ: "haven",
  ニュートラル: "neutral",
};

export default function CreateDeck() {
  const location = useLocation();
  const reduxDecks = useSelector(selectDecks);
  const deckName = location?.state?.deckName;
  const deckEdit = reduxDecks.filter((decks) => decks.name === deckName);
  const { id } = useParams();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  // Signed-in users get a share link minted for the deck when they save it.
  const { user: authUser } = useAuth();

  const [deck, setDeck] = useState([]);
  const [evoDeck, setEvoDeck] = useState([]);
  const [deckMap, setDeckMap] = useState(new Map());
  const [evoDeckMap, setEvoDeckMap] = useState(new Map());
  const [favoriteTokens, setFavoriteTokens] = useState([]);
  const [favoriteTokenMap, setFavoriteTokenMap] = useState(new Map());
  const [poolMode, setPoolMode] = useState("main"); // "main" | "evo" | "tokens"
  const [name, setName] = useState(deckName || "");
  const [deckClass, setDeckClass] = useState("");
  // Which card is the deck's cover (tile show on Home); "" = auto (middle card).
  const [cover, setCover] = useState("");
  const [cardName, setCardName] = useState(null); // inspected card (by name)
  // Which pool tile is highlighted. In the "show all printings" view several
  // tiles share a name, so the highlight is keyed by the tile (card number),
  // not the name — otherwise clicking one printing highlights them all.
  const [inspectedKey, setInspectedKey] = useState(null);
  // The specific printing being inspected, so the preview shows the same art as
  // the clicked tile (null = use the card's default name-keyed image).
  const [inspectedCardNo, setInspectedCardNo] = useState(null);
  // name -> the card number of the rarity/art the user picked for that card.
  // Builder-only and saved as an additive `art` field; the Game keeps using
  // names for everything, so this never affects gameplay or sync.
  const [artByName, setArtByName] = useState(new Map());
  const inspect = (name, key, cardNo) => {
    setCardName(name);
    setInspectedKey(key != null ? key : name);
    // When no explicit printing is given (e.g. inspecting from the deck list),
    // show the art previously chosen for this card, else its canonical printing
    // (so the rarity picker highlights the art currently in use).
    const no =
      cardNo != null ? cardNo : artByName.get(name) || canonicalNoByName.get(name) || null;
    setInspectedCardNo(no);
  };
  // Choose (or change) the rarity/art for the inspected card: updates the live
  // preview and the deck-list art, and is remembered when the deck is saved.
  const handleSelectPrinting = (no) => {
    setInspectedCardNo(no);
    if (cardName) setArtByName((m) => new Map(m).set(cardName, no));
  };

  // filters
  const [search, setSearch] = useState("");
  const [buttonFilterSet, setButtonFilterSet] = useState("all");
  const [buttonFilterClass, setButtonFilterClass] = useState("all");
  // When true (default) the pool shows each card once; when false it reveals
  // every printing (each set/rarity a card was released in).
  const [excludeDupes, setExcludeDupes] = useState(true);
  const [types, setTypes] = useState([]);
  const [traits, setTraits] = useState([]);
  const [rarities, setRarities] = useState([]);
  const [costs, setCosts] = useState([]);
  const [attacks, setAttacks] = useState([]);
  const [defenses, setDefenses] = useState([]);

  const [visibleCount, setVisibleCount] = useState(CARD_PAGE_SIZE);

  // dialogs / snackbar
  const [importTextFieldVal, setImportTextFieldVal] = useState("");
  const [openImport, setOpenImport] = useState(false);
  const [openSnack, setOpenSnack] = useState(false);
  // decklog (bushiroad) import: paste a share code or full /view/<code> URL.
  const [decklogCode, setDecklogCode] = useState("");
  const [decklogLoading, setDecklogLoading] = useState(false);
  const [decklogError, setDecklogError] = useState("");

  // ---------- responsive / mobile ----------
  // On phone-sized screens the two side columns (card preview + deck) are hidden
  // and surfaced as modals instead, leaving the card pool full-width.
  const isMobile = useMediaQuery("(max-width: 768px)");
  const [mobileInspectOpen, setMobileInspectOpen] = useState(false);
  const [mobileDeckOpen, setMobileDeckOpen] = useState(false);

  const evoNameSet = useMemo(() => new Set(allCardsEvo), []);
  const isEvoCard = (n) => evoNameSet.has(n);

  // ---------- double-sided evolved swap ----------
  const handleDoubleEvoClick = () => {
    const other = doubleEvoOtherSide(cardName);
    if (other) setCardName(other);
  };

  // ---------- deck mutation (limits preserved from the original) ----------
  // Total copies a deck holds across a card's same-name aliases (alt-art collab
  // cards share one copy limit). For a card with no alias this is just its own
  // count, so non-collab cards behave exactly as before.
  const groupCount = (map, card) =>
    sameNameCards(card).reduce((sum, n) => sum + (map.get(n) || 0), 0);

  const handleCardSelection = (card) => {
    if (mainAtLimit(card)) return;
    deckMap.set(card, (deckMap.get(card) || 0) + 1);
    setDeck((d) => [...d, card]);
  };
  const handleCardRemove = (card) => {
    if (deck.length > 0 && deckMap.has(card)) {
      if (deckMap.get(card) === 1) deckMap.delete(card);
      else deckMap.set(card, deckMap.get(card) - 1);
      const cardIndex = deck.indexOf(card);
      setDeck(deck.filter((_, idx) => idx !== cardIndex));
    }
  };
  const handleEvoCardSelection = (card) => {
    if (evoAtLimit(card)) return;
    evoDeckMap.set(card, (evoDeckMap.get(card) || 0) + 1);
    setEvoDeck((d) => [...d, card]);
  };
  const handleEvoCardRemove = (card) => {
    if (evoDeck.length > 0 && evoDeckMap.has(card)) {
      if (evoDeckMap.get(card) === 1) evoDeckMap.delete(card);
      else evoDeckMap.set(card, evoDeckMap.get(card) - 1);
      const cardIndex = evoDeck.indexOf(card);
      setEvoDeck(evoDeck.filter((_, idx) => idx !== cardIndex));
    }
  };
  const isTokenCard = (n) => typeof n === "string" && n.endsWith(" TOKEN");
  const tokenAtLimit = (card) => favoriteTokenMap.has(card);
  const handleTokenSelection = (card) => {
    if (!isTokenCard(card) || tokenAtLimit(card)) return;
    favoriteTokenMap.set(card, 1);
    setFavoriteTokenMap(new Map(favoriteTokenMap));
    setFavoriteTokens((t) => [...t, card]);
  };
  const handleTokenRemove = (card) => {
    if (!favoriteTokenMap.has(card)) return;
    favoriteTokenMap.delete(card);
    setFavoriteTokenMap(new Map(favoriteTokenMap));
    setFavoriteTokens((t) => t.filter((n) => n !== card));
  };
  const handleFillFavoriteTokens = (cards) => {
    const seen = new Set();
    const next = [];
    const map = new Map();
    for (const c of cards || []) {
      if (!isTokenCard(c) || seen.has(c)) continue;
      seen.add(c);
      next.push(c);
      map.set(c, 1);
    }
    setFavoriteTokens(next);
    setFavoriteTokenMap(map);
  };

  // copy-limit predicates (the single source of truth for the handlers above and
  // for greying / disabling UI). The default 3-copy cap counts copies across a
  // card's same-name aliases, so alt-art collab cards share one limit of 3.
  const mainAtLimit = (card) => {
    if (deck.length >= 50) return true;
    if (card === "Rapid Fire") return (deckMap.get(card) || 0) >= 6;
    if (card === "Onion Patch") return false;
    return groupCount(deckMap, card) >= 3;
  };
  const evoAtLimit = (card) => {
    if (evoDeck.length >= 10) return true;
    if (UNLIMITED_EVO.has(card)) return false;
    return groupCount(evoDeckMap, card) >= 3;
  };

  // Per-card copy max (the "/ N" shown on in-deck pool cards). null = no fixed
  // copy cap for that card (Onion Patch / Carrot / Drive Point), so only a count
  // is shown. Mirrors the copy-limit predicates above.
  const mainCopyMax = (card) => {
    if (card === "Rapid Fire") return 6;
    if (card === "Shenlong" || card === "Curse Crafter") return 1;
    if (card === "Onion Patch") return null;
    return 3;
  };
  const evoCopyMax = (card) => {
    if (UNLIMITED_EVO.has(card)) return null;
    return 3;
  };

  // Add wrappers that also remember which printing/art was chosen. They only set
  // a default art (the added tile's printing) when none is chosen yet, so adding
  // from the pool never clobbers an explicit rarity pick made in the inspector
  // (handleSelectPrinting always overrides).
  const addMain = (name, cardNo) => {
    if (cardNo) setArtByName((m) => (m.has(name) ? m : new Map(m).set(name, cardNo)));
    handleCardSelection(name);
  };
  const addEvo = (name, cardNo) => {
    if (cardNo) setArtByName((m) => (m.has(name) ? m : new Map(m).set(name, cardNo)));
    handleEvoCardSelection(name);
  };
  const addToken = (name, cardNo) => {
    if (cardNo) setArtByName((m) => (m.has(name) ? m : new Map(m).set(name, cardNo)));
    handleTokenSelection(name);
  };
  const addInspected = (name, cardNo) => {
    if (!name) return;
    if (isTokenCard(name)) addToken(name, cardNo);
    else if (isEvoCard(name)) addEvo(name, cardNo);
    else addMain(name, cardNo);
  };
  const removeInspected = (name) => {
    if (!name) return;
    if (isTokenCard(name)) handleTokenRemove(name);
    else if (isEvoCard(name)) handleEvoCardRemove(name);
    else handleCardRemove(name);
  };

  const handleFillDeckMap = (cards) => cards.forEach((c) => handleCardSelection(c));
  const handleFillEvoDeckMap = (cards) => cards.forEach((c) => handleEvoCardSelection(c));

  // ---------- load existing deck (edit) or shared base64 deck ----------
  useEffect(() => {
    if (deckEdit.length > 0) {
      const d = deckEdit[0];
      if (d.deck?.length) handleFillDeckMap(d.deck);
      if (d.evoDeck?.length) handleFillEvoDeckMap(d.evoDeck);
      if (d.favoriteTokens?.length) handleFillFavoriteTokens(d.favoriteTokens);
      if (d.class) setDeckClass(d.class);
      if (d.art) setArtByName(new Map(Object.entries(d.art)));
      if (d.cover) setCover(d.cover);
    }
    if (id) {
      try {
        const decoded = JSON.parse(atob(id));
        if (decoded[0].deck?.length) handleFillDeckMap(decoded[0].deck);
        if (decoded[0].evoDeck?.length) handleFillEvoDeckMap(decoded[0].evoDeck);
        if (decoded[0].favoriteTokens?.length) handleFillFavoriteTokens(decoded[0].favoriteTokens);
        if (decoded[0].name) setName(decoded[0].name);
        if (decoded[0].class) setDeckClass(decoded[0].class);
        if (decoded[0].art) setArtByName(new Map(Object.entries(decoded[0].art)));
        if (decoded[0].cover) setCover(decoded[0].cover);
      } catch {
        navigate("/deck");
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---------- set/class name lists (intersection like the original) ----------
  const getCardsFromName = (n) => {
    switch (n) {
      case "set 17": return set17; case "set 16": return set16; case "set 15": return set15;
      case "set 14": return set14; case "uma2": return setUMA2; case "set 13": return set13;
      case "set 12": return set12; case "sea": return setSEA; case "set 11": return set11;
      case "vg": return setVG; case "set 10": return set10; case "set 9": return set9;
      case "set 8": return set8; case "set 7": return set7; case "idol": return setIDOL;
      case "idol2": return setIDOL2; case "set 6": return set6; case "set 5": return set5;
      case "set 4": return set4; case "set 3": return set3; case "uma": return setUMA;
      case "set 2": return set2; case "set 1": return set1;
      case "set 17 evo": return set17Evo; case "set 16 evo": return set16Evo;
      case "set 15 evo": return set15Evo; case "set 14 evo": return set14Evo;
      case "uma2 evo": return setUMA2Evo; case "set 13 evo": return set13Evo;
      case "set 12 evo": return set12Evo; case "set 11 evo": return set11Evo;
      case "vg evo": return setVGEvo; case "set 10 evo": return set10Evo;
      case "set 9 evo": return set9Evo; case "set 8 evo": return set8Evo;
      case "set 7 evo": return set7Evo; case "idol evo": return setIDOLEvo;
      case "idol2 evo": return setIDOL2Evo; case "set 6 evo": return set6Evo;
      case "set 5 evo": return set5Evo; case "set 4 evo": return set4Evo;
      case "set 3 evo": return set3Evo; case "uma evo": return setUMAEvo;
      case "set 2 evo": return set2Evo; case "set 1 evo": return set1Evo;
      case "forest": return forest; case "forest evo": return forestEvo;
      case "sword": return sword; case "sword evo": return swordEvo;
      case "rune": return rune; case "rune evo": return runeEvo;
      case "dragon": return dragon; case "dragon evo": return dragonEvo;
      case "abyss": return abyss; case "abyss evo": return abyssEvo;
      case "haven": return haven; case "haven evo": return havenEvo;
      case "neutral": return neutral; case "neutral evo": return neutralEvo;
      case "all": return allCards; case "all evo": return allCardsEvo;
      // "main" = the numbered booster sets BP01–BP17 (the default view).
      case "main":
        return [].concat(set1, set2, set3, set4, set5, set6, set7, set8, set9,
          set10, set11, set12, set13, set14, set15, set16, set17);
      case "main evo":
        return [].concat(set1Evo, set2Evo, set3Evo, set4Evo, set5Evo, set6Evo,
          set7Evo, set8Evo, set9Evo, set10Evo, set11Evo, set12Evo, set13Evo,
          set14Evo, set15Evo, set16Evo, set17Evo);
      default: return allCards;
    }
  };

  // card NAME -> its printings (one per set/rarity it was released in), used to
  // expand the pool when "Exclude duplicates" is off. Tokens are included so
  // they can be filtered by Set; a few legacy tokens have no scraped printing,
  // so fall back to the card number used for their art.
  const printingsByName = useMemo(() => {
    const m = new Map();
    for (const p of cardPrintings) {
      if (HIDDEN_SETS.has(p.set)) continue;
      if (!m.has(p.name)) m.set(p.name, []);
      m.get(p.name).push(p);
    }
    for (const name of allTokens) {
      if (m.has(name)) continue;
      const cardNo = getCardNoFromName(name);
      if (!cardNo) continue;
      const d = getDetails(name) || {};
      m.set(name, [{
        name,
        cardNo,
        set: cardNo.split("-")[0],
        class: "",
        type: "token",
        cardType: d.cardType || "",
        trait: d.trait || "",
        rarity: d.rarity || "",
        cardSet: d.cardSet || "",
        cost: "",
        attack: "",
        defense: "",
      }]);
    }
    return m;
  }, []);
  // card number -> printing, so the inspector can show the exact set/rarity of
  // the printing being viewed (these differ across reprints of the same card).
  const printingByNo = useMemo(() => {
    const m = new Map();
    for (const list of printingsByName.values()) for (const p of list) m.set(p.cardNo, p);
    return m;
  }, [printingsByName]);
  // Set family of a printing: the card-number prefix with any sub-bundle letter
  // dropped (e.g. "GFB01a"/"CSD02b" -> "GFB01"/"CSD02").
  const setFamily = (code) => code.replace(/[a-z]+$/, "");
  // card NAME -> set families it has a printing in (drives the Set filter).
  const setsByName = useMemo(() => {
    const m = new Map();
    for (const list of printingsByName.values()) {
      for (const p of list) {
        if (!m.has(p.name)) m.set(p.name, new Set());
        m.get(p.name).add(setFamily(p.set));
      }
    }
    return m;
  }, [printingsByName]);
  // Ordered Set-filter options for the families actually present in the data.
  const setOptions = useMemo(() => {
    const present = new Set();
    for (const list of printingsByName.values()) for (const p of list) present.add(setFamily(p.set));
    const opts = SET_CODE_ORDER.filter((c) => present.has(c)).map((c) => ({ code: c, label: SET_CODE_LABELS[c] || c }));
    for (const c of [...present].sort()) if (!SET_CODE_ORDER.includes(c)) opts.push({ code: c, label: c });
    return opts;
  }, [printingsByName]);
  const inspectedPrinting = inspectedCardNo ? printingByNo.get(inspectedCardNo) : null;
  // Every printing of the inspected card, so its rarity/art can be chosen.
  const inspectedPrintings = cardName ? printingsByName.get(cardName) || [] : [];

  // In the dedup ("Duplicates hidden") view we show one tile per card. Pick a
  // single canonical printing per name — the one matching the name-keyed
  // cardData (its set + rarity) — and use it for the art so the displayed image
  // stays consistent with the set/rarity shown in the inspector. Falls back to
  // the first printing if none matches.
  const canonicalNoByName = useMemo(() => {
    const m = new Map();
    for (const [name, list] of printingsByName) {
      const d = getDetails(name) || {};
      const match = list.find((p) => p.cardSet === d.cardSet && p.rarity === d.rarity) || list[0];
      if (match) m.set(name, match.cardNo);
    }
    return m;
  }, [printingsByName]);

  // ---------- filtered pool (set ∩ class ∩ search ∩ detail filters) ----------
  // Each entry is { name, cardNo?, key }: `name` drives selection/limits (the
  // deck is keyed by name), `cardNo` (printings view only) picks which art to
  // show. The Tokens tab lists token cards for the favorite-tokens list.
  const displayed = useMemo(() => {
    const tokensMode = poolMode === "tokens";
    const main = poolMode === "main";
    let names;
    if (tokensMode) {
      names = allTokens.filter((n) => !HIDDEN_NAMES.has(n));
      if (buttonFilterClass !== "all") {
        names = names.filter((n) => cardClass(n) === buttonFilterClass);
      }
    } else {
      const base = main ? allCards : allCardsEvo;
      const classKey = buttonFilterClass === "all" ? (main ? "all" : "all evo") : main ? buttonFilterClass : buttonFilterClass + " evo";
      const classSet = new Set(getCardsFromName(classKey));
      names = base.filter((n) => classSet.has(n) && !n.endsWith(" TOKEN") && !HIDDEN_NAMES.has(n));
    }
    // Set filter: "all" = no constraint, "main" = the BP01–17 boosters,
    // otherwise a specific set family (card has a printing in that set).
    if (buttonFilterSet === "main") {
      if (!tokensMode) {
        const mainSet = new Set(getCardsFromName(main ? "main" : "main evo"));
        names = names.filter((n) => mainSet.has(n));
      }
    } else if (buttonFilterSet !== "all") {
      names = names.filter((n) => {
        const f = setsByName.get(n);
        return !!f && f.has(buttonFilterSet);
      });
    }
    // Search matches the card name OR its effect text, so e.g. "Storm" surfaces
    // every card whose ability text mentions it, not just cards named "Storm".
    const q = search.trim().toLowerCase();
    if (q) {
      names = names.filter((n) => {
        if (n.toLowerCase().includes(q)) return true;
        const eff = (getDetails(n) || {}).effect;
        return !!eff && eff.toLowerCase().includes(q);
      });
    }
    // Rarity is applied per-mode below (per-name when deduping, per-printing
    // when showing all printings), so exclude it from the shared name filter.
    const nameFilters = { types, traits, rarities: [], costs, attacks, defenses };
    if (hasActiveFilters(nameFilters)) names = names.filter((n) => matchesFilters(n, nameFilters));

    // A printing belongs to the selected set ("all" = any, "main" = BP01–17,
    // otherwise the exact set family). Used so a reprinted card only surfaces
    // the printings that actually belong to the filtered set.
    const inSelectedSet = (p) => {
      if (buttonFilterSet === "all") return true;
      const f = setFamily(p.set);
      if (buttonFilterSet === "main") return /^BP(0[1-9]|1[0-7])$/.test(f);
      return f === buttonFilterSet;
    };

    // Stable display order: group by set (same order as the Set dropdown —
    // newest boosters first, then crossovers, special, gloryfinder, worlds
    // beyond, showdown/starter, promos), then by card number within each set.
    // Cards whose set isn't in SET_CODE_ORDER sort to the end.
    const setRank = (code) => {
      const i = SET_CODE_ORDER.indexOf(code);
      return i === -1 ? SET_CODE_ORDER.length : i;
    };
    const noOf = (it) => it.cardNo || canonicalNoByName.get(it.name) || "";
    const sortItems = (arr) =>
      arr.sort((a, b) => {
        const na = noOf(a);
        const nb = noOf(b);
        const ra = setRank(setFamily(na.split("-")[0] || ""));
        const rb = setRank(setFamily(nb.split("-")[0] || ""));
        if (ra !== rb) return ra - rb;
        return na.localeCompare(nb, undefined, { numeric: true });
      });

    if (excludeDupes) {
      const REGULAR = new Set(["Bronze", "Silver", "Gold", "Legendary"]);
      // Represent each card by a regular-rarity printing (so the default view
      // shows its Legendary/Gold/etc. art, never an alt-art Ultimate / Special /
      // Super Special / Super Legendary / Premium), taken from the selected set
      // when one is filtered. Falls back to alt-art only if no regular exists.
      const pickRep = (n) => {
        const all = printingsByName.get(n) || [];
        const list = buttonFilterSet === "all" ? all : all.filter(inSelectedSet);
        if (!list.length) return null;
        const regs = list.filter((p) => REGULAR.has(p.rarity));
        const pool = regs.length ? regs : list;
        const d = getDetails(n) || {};
        return (
          pool.find((p) => p.cardSet === d.cardSet && p.rarity === d.rarity) ||
          pool.find((p) => p.rarity === d.rarity) ||
          pool[0]
        );
      };
      const out = [];
      for (const n of names) {
        const rep = pickRep(n);
        // Filter on the rarity that's actually shown (the chosen printing).
        const rarity = rep ? rep.rarity : (getDetails(n) || {}).rarity;
        if (rarities.length && !rarities.includes(rarity)) continue;
        out.push({ name: n, key: n, cardNo: rep ? rep.cardNo : canonicalNoByName.get(n) });
      }
      return sortItems(out);
    }

    // Show every printing of each card that belongs to the selected set; the
    // rarity filter applies per printing.
    const items = [];
    for (const n of names) {
      const prs = (printingsByName.get(n) || []).filter(inSelectedSet);
      if (prs.length) {
        for (const p of prs) {
          if (rarities.length && !rarities.includes(p.rarity)) continue;
          items.push({ name: n, cardNo: p.cardNo, key: p.cardNo });
        }
      } else if (buttonFilterSet === "all" && !rarities.length) {
        items.push({ name: n, key: n });
      }
    }
    return sortItems(items);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [poolMode, buttonFilterSet, buttonFilterClass, search, types, traits, rarities, costs, attacks, defenses, excludeDupes, printingsByName, canonicalNoByName, setsByName]);

  useEffect(() => setVisibleCount(CARD_PAGE_SIZE), [displayed]);

  // react-infinite-scroll-component only loads the next page in response to a
  // scroll event on the pool. Whenever the current page (visibleCount cards)
  // doesn't overflow the container, no scrollbar appears and the user can
  // never trigger loading the rest. Guarantee that, at any size, either every
  // card is shown or the pool overflows (giving a scrollbar that the infinite
  // scroll then uses for the remainder): keep loading pages until one of those
  // holds. A ResizeObserver re-checks on any height change of the pool — window
  // resize, browser zoom, collapsing the Filters panel, etc.
  useEffect(() => {
    const el = document.getElementById("poolScroll");
    if (!el) return;
    const fill = () => {
      if (displayed.length > visibleCount && el.scrollHeight <= el.clientHeight) {
        setVisibleCount((c) => c + CARD_PAGE_SIZE);
      }
    };
    fill();
    const ro = new ResizeObserver(fill);
    ro.observe(el);
    return () => ro.disconnect();
  }, [displayed, visibleCount]);

  // Show a card preview as soon as the page loads: the first card of an existing
  // deck if one is being loaded, otherwise the first card in the pool. Runs once.
  const initedRef = useRef(false);
  const willLoadDeck =
    (deckEdit.length > 0 &&
      ((deckEdit[0].deck && deckEdit[0].deck.length) ||
        (deckEdit[0].evoDeck && deckEdit[0].evoDeck.length))) ||
    !!id;
  useEffect(() => {
    if (initedRef.current) return;
    if (cardName) { initedRef.current = true; return; }
    const byCost = (arr) =>
      [...arr].sort((a, b) => {
        const ca = getCost(a), cb = getCost(b);
        const va = ca == null ? 99 : ca, vb = cb == null ? 99 : cb;
        return va !== vb ? va - vb : a.localeCompare(b);
      });
    if (deck.length > 0) { initedRef.current = true; inspect(byCost([...deckMap.keys()])[0]); }
    else if (evoDeck.length > 0) { initedRef.current = true; inspect(byCost([...evoDeckMap.keys()])[0]); }
    // Auto-inspecting the first pool card is a desktop convenience (it fills the
    // inspector panel). On mobile that would visibly "select" a random card —
    // showing its control bar at 0/3 — so skip it for an empty deck there.
    else if (!willLoadDeck && displayed.length > 0 && !isMobile) { initedRef.current = true; inspect(displayed[0].name, displayed[0].key, displayed[0].cardNo); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deck, evoDeck, displayed, cardName, willLoadDeck, isMobile]);

  // ---------- inspector ----------
  const inspectedIsToken = cardName ? isTokenCard(cardName) : false;
  const inspectedIsEvo = cardName ? isEvoCard(cardName) : false;
  const inspectedCount = cardName
    ? inspectedIsToken
      ? (favoriteTokenMap.get(cardName) || 0)
      : groupCount(inspectedIsEvo ? evoDeckMap : deckMap, cardName)
    : 0;
  const inspectedAtLimit = cardName
    ? inspectedIsToken
      ? tokenAtLimit(cardName)
      : inspectedIsEvo ? evoAtLimit(cardName) : mainAtLimit(cardName)
    : true;
  const navInspect = (dir) => {
    let idx = displayed.findIndex((it) => (it.key ?? it.name) === inspectedKey);
    if (idx === -1) idx = displayed.findIndex((it) => it.name === cardName);
    if (idx === -1) return;
    const ni = idx + dir;
    if (ni >= 0 && ni < displayed.length) inspect(displayed[ni].name, displayed[ni].key, displayed[ni].cardNo);
  };

  // ---------- import / export ----------
  const handleDeckImport = () => {
    const val = (importTextFieldVal || "").split("\n\n");
    const parseBlock = (block) => {
      const out = [];
      for (const line of block.split("\n")) {
        const num = parseInt(line[0]);
        if (Number.isNaN(num)) continue;
        for (let i = 0; i < num; i++) out.push(line.slice(2));
      }
      return out;
    };
    if (val.length === 2) {
      handleFillDeckMap(parseBlock(val[0]));
      handleFillEvoDeckMap(parseBlock(val[1]));
    } else if (val.length === 1) {
      handleFillDeckMap(parseBlock(val[0]));
    }
    setOpenImport(false);
  };
  const handleClearImport = () => {
    setDeck([]); setDeckMap(new Map()); setEvoDeck([]); setEvoDeckMap(new Map());
    setFavoriteTokens([]); setFavoriteTokenMap(new Map());
    setImportTextFieldVal("");
  };

  // Replace the whole deck with imported cards. Builds fresh state objects
  // directly (rather than going through handleCardSelection, which reads stale
  // render-time deck lengths) so re-importing over a full deck works cleanly.
  // Still honours per-card copy caps and the 50/10 deck-size limits.
  const applyImportedDeck = (mainNames, evoNames) => {
    const build = (names, copyMaxOf, totalCap) => {
      const map = new Map();
      const arr = [];
      for (const c of names) {
        if (arr.length >= totalCap) break;
        const max = copyMaxOf(c);
        // Cap by copies across same-name aliases so a shared limit isn't doubled.
        if (max != null && groupCount(map, c) >= max) continue;
        map.set(c, (map.get(c) || 0) + 1);
        arr.push(c);
      }
      return { map, arr };
    };
    const m = build(mainNames, mainCopyMax, 50);
    const e = build(evoNames, evoCopyMax, 10);
    setDeck(m.arr); setDeckMap(m.map);
    setEvoDeck(e.arr); setEvoDeckMap(e.map);
  };

  // Fetch a deck from bushiroad decklog (via the server proxy — decklog sends no
  // CORS headers, so the browser can't call it directly) and fill the builder.
  const handleDecklogImport = async () => {
    const code = extractDecklogCode(decklogCode);
    if (!code) { setDecklogError("Enter a decklog code or URL."); return; }
    setDecklogLoading(true); setDecklogError("");
    try {
      const base = SERVER_URL.replace(/\/$/, "");
      const site = detectDecklogSite(decklogCode);
      const res = await fetch(`${base}/api/decklog/${code}${site ? `?site=${site}` : ""}`);
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error || `Request failed (${res.status})`);
      }
      const data = await res.json();
      const mainNames = [];
      const evoNames = [];
      const missing = [];
      // name -> the exact printing (card number) decklog listed it at, so the
      // imported deck shows the same rarity/art the user picked there. Keyed by
      // name (like artByName); first printing seen for a name wins.
      const art = {};
      // decklog splits a deck across separate arrays: `list` is the main deck
      // and `sub_list` is the evolve deck (`p_list` is the leader, ignored).
      // Each entry already carries the specific printing's card_number.
      const collect = (entries, out) => {
        for (const c of entries || []) {
          const p = PRINTING_BY_DECKLOG_NO[c.card_number];
          if (!p) { missing.push(c.card_number); continue; }
          // Store our own card number (not decklog's) so the art/texture resolves
          // even when the JP site reported it without the "EN" suffix.
          if (!(p.name in art)) art[p.name] = p.cardNo;
          const n = Math.max(1, c.num || 1);
          for (let i = 0; i < n; i++) out.push(p.name);
        }
      };
      collect(data.list, mainNames);
      collect(data.sub_list, evoNames);
      if (mainNames.length === 0 && evoNames.length === 0) {
        throw new Error("None of this deck's cards were recognised.");
      }
      applyImportedDeck(mainNames, evoNames);
      // Replace the art map to match the freshly imported deck (applyImportedDeck
      // likewise replaces the deck rather than merging).
      setArtByName(new Map(Object.entries(art)));
      // Adopt decklog's class + title when we can, so the deck is ready to save.
      const cls = CLASS_KEY_BY_LABEL[data.deck_param2] || DECKLOG_JP_CLASS[data.deck_param2];
      if (cls) setDeckClass(cls);
      if (data.title && !name) setName(data.title);
      if (missing.length) {
        setDecklogError(
          `Imported, but ${missing.length} card(s) weren't recognised and were skipped.`,
        );
      } else {
        setOpenImport(false);
        setDecklogCode("");
      }
    } catch (e) {
      setDecklogError(e.message || "Failed to import from decklog.");
    } finally {
      setDecklogLoading(false);
    }
  };
  const handleDeckImportFormat = () => {
    let s1 = ""; deckMap.forEach((v, k) => (s1 += `${v} ${k}\n`));
    let s2 = ""; evoDeckMap.forEach((v, k) => (s2 += `${v} ${k}\n`));
    s1 = s1.slice(0, -1); s2 = s2.slice(0, -1);
    return evoDeckMap.size > 0 ? s1 + "\n\n" + s2 : s1;
  };
  const handleOpenSnack = () => {
    navigator.clipboard.writeText(handleDeckImportFormat());
    setOpenSnack(true);
  };

  // ---------- save ----------
  // Class is now required: the lobby board labels each game by its host's deck
  // class, so a deck must declare one before it can be saved.
  const canCreate =
    deck.length >= 40 && name.trim().length > 0 && deckClass !== "";
  const handleSubmit = async () => {
    if (!canCreate) return;
    // `art` (name -> chosen printing card number) is an additive field; the Game
    // ignores it and continues to read `deck`/`evoDeck` as name lists.
    const art = {};
    for (const [n, no] of artByName) if (deckMap.has(n) || evoDeckMap.has(n) || favoriteTokenMap.has(n)) art[n] = no;
    // Keep the cover pointing at a card actually in the deck (main, evolve, or favorite tokens);
    // otherwise it resets to auto so Home doesn't render a dead image.
    const coverInDeck = deck.includes(cover) || evoDeck.includes(cover) || favoriteTokens.includes(cover);
    const saved = { name, class: deckClass, deck, evoDeck, favoriteTokens, art, cover: coverInDeck ? cover : "" };

    // Every deck gets its URL at save time, so Preview always has one page to
    // open. The share starts private — it 404s for anyone but the owner until
    // they share it — and only exists for signed-in users, since the table's
    // insert policy (rightly) requires a Discord login. `shareId` is additive:
    // decks saved before this, and decks saved logged out, simply lack it.
    let shareId = deckEdit[0]?.shareId ?? null;
    if (authUser) {
      try {
        const share = await ensureShare({
          userId: authUser.id,
          ownerName: discordName(authUser),
          deck: saved,
          shareId,
        });
        shareId = share.id;
        // Keep the share's snapshot in step with the deck on every save, so the
        // /decks/<id> link (and its unfurl image) reflects the latest edit
        // without the owner having to press "Update snapshot". A public share
        // also needs its preview image redrawn, so hand updateShare a renderer;
        // a private share ignores it, having no image until it's shared.
        await updateShare({
          share,
          ownerName: discordName(authUser),
          deck: saved,
          renderImage: (id) =>
            renderDeckShareImage({
              deck: saved,
              ownerName: discordName(authUser),
              url: shareUrl(id),
            }),
        });
      } catch (e) {
        // Saving the deck matters more than minting its link; Preview falls
        // back to creating one on demand.
        console.warn("Couldn’t mint a deck link:", e.message || e);
      }
    }

    dispatch(deleteDeck(deckName));
    dispatch(createDeck({ ...saved, shareId }));
    navigate("/");
  };

  const clearFilters = () => {
    setTypes([]); setTraits([]); setRarities([]); setCosts([]); setAttacks([]); setDefenses([]);
  };

  // On mobile, tapping a card pops the preview modal open over the pool.
  const handleInspect = (n, key, cardNo) => {
    inspect(n, key, cardNo);
    if (isMobile) setMobileInspectOpen(true);
  };
  // Tapping a deck row (inside the deck modal) inspects that card; on mobile it
  // surfaces the preview modal on top of the deck modal.
  const handleDeckInspect = (n) => {
    inspect(n);
    if (isMobile) setMobileInspectOpen(true);
  };

  const inspectorEl = (
    <CardInspector
      name={cardName}
      cardNo={inspectedCardNo}
      rarity={inspectedPrinting ? inspectedPrinting.rarity : undefined}
      cardSet={inspectedPrinting ? inspectedPrinting.cardSet : undefined}
      printings={inspectedPrintings}
      selectedCardNo={inspectedCardNo}
      onSelectPrinting={handleSelectPrinting}
      count={inspectedCount}
      atLimit={inspectedAtLimit}
      isDouble={cardName ? isDoubleEvo(cardName) : false}
      onAdd={() => addInspected(cardName, inspectedCardNo)}
      onRemove={() => removeInspected(cardName)}
      onPrev={() => navInspect(-1)}
      onNext={() => navInspect(1)}
      onSwap={handleDoubleEvoClick}
      large={isMobile}
    />
  );

  const deckPanelEl = (
    <DeckPanel
      deckMap={deckMap} evoDeckMap={evoDeckMap}
      deckLen={deck.length} evoLen={evoDeck.length}
      favoriteTokenMap={favoriteTokenMap} favoriteLen={favoriteTokens.length}
      artNoOf={(n) => artByName.get(n) || null}
      onInspect={handleDeckInspect}
      onAdd={handleCardSelection} onAddEvo={handleEvoCardSelection}
      onRemove={handleCardRemove} onRemoveEvo={handleEvoCardRemove}
      onAddToken={handleTokenSelection} onRemoveToken={handleTokenRemove}
      isAtLimit={mainAtLimit} isEvoAtLimit={evoAtLimit} isTokenAtLimit={tokenAtLimit}
      copyMaxOf={mainCopyMax} evoCopyMaxOf={evoCopyMax} isMobile={isMobile}
      name={name} onNameChange={setName}
      deckClass={deckClass} onDeckClass={setDeckClass}
      cover={cover} onCoverChange={setCover}
      canCreate={canCreate} onCreate={handleSubmit}
      onImport={() => setOpenImport(true)} onExport={handleOpenSnack}
    />
  );

  return (
    <div
      onContextMenu={(e) => e.preventDefault()}
      style={{
        height: "100vh", width: "100vw", display: "flex", flexDirection: "column",
        background: "url(" + wallpaper3 + ") center center fixed", backgroundSize: "cover",
        overflow: "hidden",
      }}
    >
      {/* top bar */}
      <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 16px", color: COLORS.text }}>
        <div style={{ display: "flex", alignItems: "center", cursor: "pointer", gap: 4 }} onClick={() => navigate("/")}>
          <ReplyIcon sx={{ fontSize: 30 }} />
          <span style={{ fontFamily: FONT, fontSize: 16 }}>Home</span>
        </div>
        <div style={{ flex: 1 }} />
        {/* On mobile the deck column is hidden; this button opens it as a modal. */}
        {isMobile && (
          <Button
            size="small" variant="outlined" onClick={() => setMobileDeckOpen(true)}
            startIcon={<StyleIcon />}
            sx={{ color: COLORS.text, borderColor: COLORS.border, fontFamily: FONT, textTransform: "none" }}
          >
            Deck ({deck.length})
          </Button>
        )}
      </div>

      {/* body — 3 columns on desktop; pool-only on mobile (sides become modals) */}
      <div style={{ flex: 1, minHeight: 0, display: "flex", gap: 10, padding: isMobile ? "0 0 6px" : "0 12px 12px" }}>
        {/* LEFT — inspector (desktop only) */}
        {!isMobile && <aside style={{ ...col(420), overflowY: "hidden" }}>{inspectorEl}</aside>}

        {/* CENTER — filters + pool */}
        <main style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", background: COLORS.panel, borderRadius: 12, overflow: "hidden" }}>
          <FilterBar
            poolMode={poolMode} onPoolMode={setPoolMode}
            search={search} onSearch={setSearch}
            set={buttonFilterSet} onSet={setButtonFilterSet} setOptions={setOptions}
            klass={buttonFilterClass} onClass={setButtonFilterClass}
            types={types} onTypes={setTypes}
            traits={traits} onTraits={setTraits}
            rarities={rarities} onRarities={setRarities}
            costs={costs} onCosts={setCosts}
            attacks={attacks} onAttacks={setAttacks}
            defenses={defenses} onDefenses={setDefenses}
            excludeDupes={excludeDupes} onExcludeDupes={setExcludeDupes}
            onClear={clearFilters}
            isMobile={isMobile}
          />
          <div id="poolScroll" style={{ flex: 1, minHeight: 0, overflowY: "auto", background: COLORS.inset }}>
            <CardGrid
              items={displayed}
              visibleCount={visibleCount}
              onLoadMore={() => setVisibleCount((c) => c + CARD_PAGE_SIZE)}
              hasMore={displayed.length > visibleCount}
              scrollTargetId="poolScroll"
              inspectedKey={inspectedKey}
              onInspect={handleInspect}
              onSelect={inspect}
              onAdd={poolMode === "tokens" ? addToken : poolMode === "main" ? addMain : addEvo}
              onRemove={poolMode === "tokens" ? handleTokenRemove : poolMode === "main" ? handleCardRemove : handleEvoCardRemove}
              isAtLimit={poolMode === "tokens" ? tokenAtLimit : poolMode === "main" ? mainAtLimit : evoAtLimit}
              countOf={poolMode === "tokens" ? (n) => favoriteTokenMap.get(n) || 0 : poolMode === "main" ? (n) => groupCount(deckMap, n) : (n) => groupCount(evoDeckMap, n)}
              copyMaxOf={poolMode === "tokens" ? () => 1 : poolMode === "main" ? mainCopyMax : evoCopyMax}
              isMobile={isMobile}
            />
          </div>
        </main>

        {/* RIGHT — deck (desktop only) */}
        {!isMobile && <aside style={col(340)}>{deckPanelEl}</aside>}
      </div>

      {/* mobile: card preview modal */}
      {isMobile && (
        <Dialog
          open={mobileInspectOpen}
          onClose={() => setMobileInspectOpen(false)}
          fullScreen
          PaperProps={{
            sx: {
              // Transparent so the dimmed pool behind shows through; only the
              // centered panel card is opaque.
              backgroundColor: "transparent",
              backgroundImage: "none",
              boxShadow: "none",
            },
          }}
        >
          <div style={{ position: "relative", height: "100%", overflow: "hidden" }}>
            <IconButton
              onClick={() => setMobileInspectOpen(false)}
              sx={{
                position: "absolute", top: 10, right: 10, zIndex: 3, color: COLORS.text,
                background: "rgba(0,0,0,0.45)", "&:hover": { background: "rgba(0,0,0,0.65)" },
              }}
            >
              <CloseIcon />
            </IconButton>
            <div style={{ height: "100%", display: "flex", padding: "18px 14px", boxSizing: "border-box" }}>
              {/* Fixed-height panel card (like the desktop left column): the card
                  image stays anchored at the top and the effect text scrolls
                  inside, so navigating between cards no longer shifts the layout. */}
              <div style={{ width: "100%", maxWidth: 640, margin: "0 auto", background: "rgba(28, 31, 38, 0.97)", borderRadius: 16, padding: 16, boxSizing: "border-box", boxShadow: "0 12px 40px rgba(0,0,0,0.65), 0 0 0 1px rgba(255,255,255,0.06)", display: "flex", flexDirection: "column" }}>
                {inspectorEl}
              </div>
            </div>
          </div>
        </Dialog>
      )}

      {/* mobile: deck modal (opened from the top bar) */}
      {isMobile && (
        <Dialog
          open={mobileDeckOpen}
          onClose={() => setMobileDeckOpen(false)}
          fullScreen
          PaperProps={{ sx: { background: COLORS.inset2, backgroundImage: "none" } }}
        >
          <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "10px 14px", borderBottom: `1px solid ${COLORS.border}` }}>
              <span style={{ fontFamily: FONT, color: COLORS.text, fontSize: 18, fontWeight: 700 }}>Deck</span>
              <IconButton onClick={() => setMobileDeckOpen(false)} sx={{ color: COLORS.text }}>
                <CloseIcon />
              </IconButton>
            </div>
            <div style={{ flex: 1, minHeight: 0, padding: "12px 30px" }}>
              {deckPanelEl}
            </div>
          </div>
        </Dialog>
      )}

      {/* import dialog */}
      <Dialog open={openImport} onClose={() => setOpenImport(false)} PaperProps={{ component: "form" }} fullWidth maxWidth="sm">
        <DialogTitle>Import Deck</DialogTitle>
        <DialogContent>
          <DialogContentText sx={{ fontWeight: 600 }}>From decklog</DialogContentText>
          <DialogContentText sx={{ fontSize: 13 }}>
            Paste a bushiroad decklog code or share URL — English or Japanese (e.g.
            https://decklog-en.bushiroad.com/view/26JXU or https://decklog.bushiroad.com/view/4UUZP).
          </DialogContentText>
          <div style={{ display: "flex", gap: 8, alignItems: "flex-start", marginTop: 6 }}>
            <TextField
              autoFocus margin="dense" fullWidth variant="standard" placeholder="decklog code or URL"
              value={decklogCode}
              onChange={(e) => { setDecklogCode(e.target.value); setDecklogError(""); }}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); handleDecklogImport(); } }}
              disabled={decklogLoading}
            />
            <Button
              onClick={handleDecklogImport} disabled={decklogLoading || !decklogCode.trim()}
              variant="contained" sx={{ mt: 1, flexShrink: 0, whiteSpace: "nowrap" }}
              startIcon={decklogLoading ? <CircularProgress size={16} color="inherit" /> : null}
            >
              {decklogLoading ? "Loading…" : "Import"}
            </Button>
          </div>
          {decklogError && (
            <DialogContentText sx={{ color: COLORS.danger || "#e57373", fontSize: 13, mt: 1 }}>
              {decklogError}
            </DialogContentText>
          )}

          <Divider sx={{ my: 2 }} />

          <DialogContentText sx={{ fontWeight: 600 }}>Paste a decklist</DialogContentText>
          <DialogContentText sx={{ fontSize: 13 }}>Count + card name per line; a blank line separates main and evolve.</DialogContentText>
          <TextField required margin="dense" fullWidth multiline variant="standard"
            value={importTextFieldVal} onChange={(e) => setImportTextFieldVal(e.target.value)} />
        </DialogContent>
        <DialogActions>
          <Button onClick={handleDeckImport}>Submit</Button>
          <Button onClick={handleClearImport}>Clear</Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={openSnack} anchorOrigin={{ vertical: "top", horizontal: "center" }}
        autoHideDuration={3000} onClose={() => setOpenSnack(false)}
        action={<IconButton size="small" color="inherit" onClick={() => setOpenSnack(false)}><CloseIcon fontSize="small" /></IconButton>}
      >
        <SnackbarContent sx={{ backgroundColor: COLORS.glow }} message="Copied decklist to clipboard" />
      </Snackbar>
    </div>
  );
}

const col = (w) => ({
  width: w, flexShrink: 0, background: COLORS.panel, borderRadius: 12,
  padding: 14, overflowY: "auto", display: "flex", flexDirection: "column",
});
