const SUITS = [{ key: "S", symbol: "♠" }, { key: "H", symbol: "♥" }, { key: "D", symbol: "♦" }, { key: "C", symbol: "♣" }];
const RANKS = ["2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"];
const STREETS = ["Pre-flop", "Flop", "Turn", "River", "Showdown"];
const POKER_VARIANTS = {
  holdem: {
    privateCards: 2, communityCards: 5, rule: "best",
    description: "Enter five community cards and each player’s two private cards.",
    note: "Best five cards from any combination of private and community cards."
  },
  omaha: {
    privateCards: 4, communityCards: 5, rule: "omaha",
    description: "Enter five community cards and each player’s four private cards.",
    note: "Omaha hands must use exactly two private cards and exactly three community cards."
  },
  draw5: {
    privateCards: 5, communityCards: 0, rule: "five",
    description: "Enter the five private cards held by each player.",
    note: "Five-card draw: compare each player’s five-card hand. There are no community cards."
  },
  stud7: {
    privateCards: 7, communityCards: 0, maxPlayers: 7, rule: "best",
    description: "Enter all seven cards dealt to each player.",
    note: "Seven-card stud: the best five-card hand wins. A standard 52-card deck supports up to seven players."
  }
};
let setupPlayers = [{ name: "Player 1", stack: 1000 }, { name: "Player 2", stack: 1000 }];
let calcPlayers = [{ name: "Player 1" }, { name: "Player 2" }];
let game = null;
let dealerIndex = 0;
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

function updateThemeButton() {
  const isDark = document.documentElement.dataset.theme === "dark";
  $("#theme-icon").textContent = isDark ? "☀" : "☾";
  $("#theme-label").textContent = isDark ? "Light mode" : "Dark mode";
  $("#theme-toggle").setAttribute("aria-label", `Switch to ${isDark ? "light" : "dark"} mode`);
  $('meta[name="theme-color"]').content = isDark ? "#151c18" : "#f5f3ed";
}
const savedTheme = localStorage.getItem("felt-theme");
document.documentElement.dataset.theme = savedTheme === "dark" ? "dark" : "light";
updateThemeButton();
$("#theme-toggle").addEventListener("click", () => {
  const nextTheme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = nextTheme;
  localStorage.setItem("felt-theme", nextTheme);
  updateThemeButton();
});

function switchPage(pageId) {
  $$(".tab").forEach(tab => tab.classList.toggle("active", tab.dataset.page === pageId));
  $$(".page").forEach(page => page.classList.toggle("active", page.id === pageId));
}
$$(".tab").forEach(tab => tab.addEventListener("click", () => switchPage(tab.dataset.page)));
$$("[data-go-page]").forEach(button => button.addEventListener("click", () => switchPage(button.dataset.goPage)));

function renderSetupPlayers() {
  const host = $("#setup-players");
  host.replaceChildren();
  setupPlayers.forEach((player, index) => {
    const row = document.createElement("div");
    row.className = "player-row";
    row.innerHTML = `<span class="player-index">${String(index + 1).padStart(2, "0")}</span>
      <input class="field setup-name" aria-label="Player ${index + 1} name" maxlength="20" value="${escapeHtml(player.name)}">
      <div class="field-wrap"><input class="field setup-stack" aria-label="Player ${index + 1} starting points" type="number" min="1" value="${player.stack}"><span class="field-suffix">points</span></div>
      <button class="icon-button remove-setup-player" aria-label="Remove player ${index + 1}" ${setupPlayers.length <= 2 ? "disabled" : ""}>×</button>`;
    $(".setup-name", row).addEventListener("input", event => { setupPlayers[index].name = event.target.value; });
    $(".setup-stack", row).addEventListener("input", event => { setupPlayers[index].stack = Number(event.target.value); });
    $(".remove-setup-player", row).addEventListener("click", () => {
      if (setupPlayers.length > 2) { setupPlayers.splice(index, 1); renderSetupPlayers(); }
    });
    host.append(row);
  });
}
$("#add-player").addEventListener("click", () => {
  if (setupPlayers.length >= 8) return;
  setupPlayers.push({ name: `Player ${setupPlayers.length + 1}`, stack: 1000 });
  renderSetupPlayers();
});
renderSetupPlayers();

function startGame() {
  const notice = $("#setup-notice");
  notice.classList.remove("show");
  const small = Number($("#small-blind").value);
  const big = Number($("#big-blind").value);
  for (const p of setupPlayers) {
    p.name = p.name.trim();
    if (!p.name || !Number.isInteger(Number(p.stack)) || Number(p.stack) <= 0) {
      notice.textContent = "Give every player a name and a positive whole-number starting stack.";
      notice.classList.add("show");
      return;
    }
  }
  if (!Number.isInteger(small) || !Number.isInteger(big) || small <= 0 || big < small || setupPlayers.some(p => Number(p.stack) < small)) {
    notice.textContent = "Blinds must be positive whole numbers, the big blind must be at least the small blind, and each stack must cover the small blind.";
    notice.classList.add("show");
    return;
  }
  const seats = setupPlayers.map(p => ({ name: p.name, stack: Number(p.stack), folded: false, allIn: false, bet: 0, acted: false }));
  const n = seats.length;
  const sbIndex = n === 2 ? dealerIndex % n : (dealerIndex + 1) % n;
  const bbIndex = n === 2 ? (dealerIndex + 1) % n : (dealerIndex + 2) % n;
  const postBlind = (index, amount) => {
    const paid = Math.min(seats[index].stack, amount);
    seats[index].stack -= paid;
    seats[index].bet = paid;
    seats[index].allIn = seats[index].stack === 0;
  };
  postBlind(sbIndex, small);
  postBlind(bbIndex, big);
  game = { players: seats, pot: seats.reduce((sum, p) => sum + p.bet, 0), currentBet: Math.max(...seats.map(p => p.bet)), street: 0, actor: n === 2 ? dealerIndex % n : (dealerIndex + 3) % n, bigBlind: big, complete: false, settled: false, payout: 0 };
  if (seats.filter(p => !p.allIn).length === 0) game.actor = -1;
  $("#setup-view").hidden = true;
  $("#game-view").hidden = false;
  $("#round-panel").hidden = true;
  $("#action-panel").hidden = false;
  renderGame();
}
$("#start-game").addEventListener("click", startGame);
$("#new-game").addEventListener("click", () => {
  dealerIndex = game ? (dealerIndex + 1) % game.players.length : 0;
  if (game) setupPlayers = game.players.map(p => ({ name: p.name, stack: p.stack }));
  game = null;
  $("#game-view").hidden = true;
  $("#setup-view").hidden = false;
  $("#setup-notice").classList.remove("show");
  renderSetupPlayers();
});
$("#next-hand").addEventListener("click", () => {
  if (!game || !game.settled) return;
  dealerIndex = (dealerIndex + 1) % game.players.length;
  setupPlayers = game.players.map(p => ({ name: p.name, stack: p.stack }));
  game = null;
  $("#game-view").hidden = true;
  $("#setup-view").hidden = false;
  renderSetupPlayers();
});

function findNextActor(from) {
  if (!game) return -1;
  for (let step = 1; step <= game.players.length; step++) {
    const index = (from + step + game.players.length) % game.players.length;
    const p = game.players[index];
    if (!p.folded && !p.allIn && !p.acted) return index;
  }
  return -1;
}
function roundIsComplete() {
  const remaining = game.players.filter(p => !p.folded);
  if (remaining.length <= 1) return true;
  const canAct = remaining.filter(p => !p.allIn);
  if (canAct.length <= 1) return true;
  return canAct.every(p => p.acted && p.bet === game.currentBet);
}
function renderGame() {
  if (!game) return;
  $("#pot-value").textContent = `${game.pot} pts`;
  $("#street-steps").innerHTML = STREETS.map((street, i) => `<span class="street ${i === game.street ? "current" : ""}">${street}</span>`).join("");
  const seats = $("#table-seats");
  seats.replaceChildren();
  game.players.forEach((p, i) => {
    const seat = document.createElement("div");
    seat.className = `seat${p.folded ? " folded" : ""}${i === game.actor ? " current" : ""}`;
    seat.innerHTML = `${i === dealerIndex ? '<span class="seat-marker">Dealer</span>' : ""}
      <span class="seat-name">${escapeHtml(p.name)}${p.folded ? " · folded" : p.allIn ? " · all-in" : ""}</span>
      <span class="seat-stack">${p.stack} pts</span><span class="seat-bet">Bet ${p.bet}</span>`;
    seats.append(seat);
  });
  const live = game.players.filter(p => !p.folded);
  const notice = $("#game-notice");
  notice.classList.remove("show");
  if (game.complete || live.length <= 1) {
    game.complete = true;
    $("#turn-label").textContent = live.length === 1 ? `${live[0].name} wins the pot` : "Betting rounds complete";
    $("#action-panel").hidden = true;
    $("#round-panel").hidden = false;
    $("#next-round").hidden = true;
    $("#settlement-controls").hidden = game.settled || live.length <= 1;
    $("#settlement-notice").classList.remove("show");
    $("#next-hand").hidden = !game.settled;
    $("#to-calculator").hidden = game.settled || live.length <= 1;
    if (live.length === 1) {
      $("#round-panel").querySelector("h2").textContent = `${live[0].name} wins`;
      $("#round-panel").querySelector(".subline").textContent = game.settled
        ? `Everyone else folded. ${live[0].name} was awarded ${game.payout} points.`
        : "Everyone else folded.";
    } else if (game.settled) {
      $("#round-panel").querySelector("h2").textContent = "Pot settled";
      $("#round-panel").querySelector(".subline").textContent = "The awarded points are back in the players’ stacks.";
    } else {
      $("#round-panel").querySelector("h2").textContent = "Ready for showdown";
      $("#round-panel").querySelector(".subline").textContent = game.street >= 4
        ? "Compare the physical hands with the winner calculator, then award the pot below."
        : "Betting rounds complete. Compare the physical hands with the winner calculator, then award the pot below.";
      const winnerSelect = $("#settlement-player");
      winnerSelect.innerHTML = game.players.map((p, index) => !p.folded
        ? `<option value="${index}">${escapeHtml(p.name)}</option>` : "").join("");
      $("#settlement-amount").value = game.pot;
      $("#settlement-amount").max = game.pot;
    }
    return;
  }
  if (roundIsComplete()) {
    $("#turn-label").textContent = "Everyone has acted";
    $("#action-panel").hidden = true;
    $("#round-panel").hidden = false;
    $("#settlement-controls").hidden = true;
    $("#next-hand").hidden = true;
    $("#to-calculator").hidden = false;
    $("#round-panel").querySelector("h2").textContent = game.street >= 3 ? "Ready for showdown" : "Round complete";
    $("#round-panel").querySelector(".subline").textContent = game.street >= 3
      ? "The river betting is complete. Compare the physical hands with the winner calculator."
      : "Everyone has acted. Deal the next cards at your table, then continue.";
    $("#next-round").hidden = false;
    $("#next-round").textContent = game.street >= 3 ? "Finish hand →" : `Deal ${STREETS[game.street + 1]} →`;
    return;
  }
  if (game.actor < 0 || game.players[game.actor].folded || game.players[game.actor].allIn || game.players[game.actor].acted) {
    game.actor = findNextActor((game.actor + game.players.length - 1) % game.players.length);
  }
  if (game.actor < 0) {
    $("#turn-label").textContent = "Round complete";
    $("#action-panel").hidden = true;
    $("#round-panel").hidden = false;
    return;
  }
  const player = game.players[game.actor];
  const due = Math.max(0, game.currentBet - player.bet);
  $("#turn-label").textContent = `${player.name} to act`;
  $("#action-title").textContent = `${player.name}'s turn`;
  $("#action-subline").textContent = `${STREETS[game.street]} · ${player.stack} points behind`;
  $("#call-info").textContent = due ? `To call: ${Math.min(due, player.stack)} pts` : "No bet to call — check or open the betting.";
  $("#check-call").textContent = due ? `Call ${Math.min(due, player.stack)}` : "Check";
  $("#raise-amount").value = Math.min(game.currentBet + game.bigBlind, player.bet + player.stack);
  $("#raise-amount").min = game.currentBet + game.bigBlind;
  $("#raise-button").textContent = game.currentBet ? "Raise to" : "Bet";
  $("#action-panel").hidden = false;
  $("#round-panel").hidden = true;
}
function takeAction(action) {
  if (!game || game.actor < 0) return;
  const player = game.players[game.actor];
  const previousActor = game.actor;
  if (action === "fold") {
    player.folded = true;
    player.acted = true;
  } else if (action === "check") {
    const owed = Math.max(0, game.currentBet - player.bet);
    if (owed > 0 && player.stack === 0) {
      player.acted = true;
    } else if (owed > 0) {
      const paid = Math.min(owed, player.stack);
      player.stack -= paid;
      player.bet += paid;
      game.pot += paid;
      player.allIn = player.stack === 0;
      player.acted = true;
    } else {
      player.acted = true;
    }
  } else if (action === "raise") {
    const target = Number($("#raise-amount").value);
    const maxTarget = player.bet + player.stack;
    if (!Number.isInteger(target) || target <= game.currentBet || target > maxTarget || target < game.currentBet + game.bigBlind) {
      const notice = $("#game-notice");
      notice.textContent = `Raise to at least ${game.currentBet + game.bigBlind} and no more than ${maxTarget} points.`;
      notice.className = "notice error show";
      return;
    }
    const paid = target - player.bet;
    player.stack -= paid;
    player.bet = target;
    player.allIn = player.stack === 0;
    game.pot += paid;
    game.currentBet = target;
    game.players.forEach((p, i) => { if (!p.folded && i !== previousActor && !p.allIn) p.acted = false; });
    player.acted = true;
  }
  if (game.players.filter(p => !p.folded).length <= 1) {
    const winner = game.players.find(p => !p.folded);
    if (winner) {
      game.payout = game.pot;
      winner.stack += game.pot;
      game.pot = 0;
      game.settled = true;
    }
    game.actor = -1;
  } else {
    game.actor = findNextActor(previousActor);
  }
  renderGame();
}
$$(".action-buttons button").forEach(button => button.addEventListener("click", () => takeAction(button.dataset.action)));
$("#raise-button").addEventListener("click", () => takeAction("raise"));
$("#next-round").addEventListener("click", () => {
  if (!game) return;
  if (game.street >= 3) {
    game.complete = true;
    game.street = 4;
    renderGame();
    $("#next-round").hidden = true;
    $("#round-panel").querySelector(".subline").textContent = "Showdown! Compare the physical hands with the winner calculator and settle the pot.";
    return;
  }
  game.street++;
  game.currentBet = 0;
  game.players.forEach(p => { p.bet = 0; p.acted = p.folded || p.allIn; });
  game.actor = findNextActor(dealerIndex);
  renderGame();
});
$("#award-points").addEventListener("click", () => {
  if (!game || game.settled) return;
  const winnerIndex = Number($("#settlement-player").value);
  const amount = Number($("#settlement-amount").value);
  const winner = game.players[winnerIndex];
  const notice = $("#settlement-notice");
  notice.classList.remove("show");
  if (!winner || !Number.isInteger(amount) || amount <= 0 || amount > game.pot) {
    notice.textContent = `Choose an active player and award between 1 and ${game.pot} points.`;
    notice.classList.add("show");
    return;
  }
  winner.stack += amount;
  game.pot -= amount;
  if (game.pot === 0) {
    game.settled = true;
  }
  game.payout += amount;
  renderGame();
});
$("#to-calculator").addEventListener("click", () => switchPage("calculator-page"));

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
}
function cardOptions() {
  return `<option value="">—</option>` + SUITS.map(suit => RANKS.map(rank =>
    `<option value="${rank}${suit.key}">${rank}${suit.symbol}</option>`).join("")).join("");
}
function renderCardInputs() {
  const variant = POKER_VARIANTS[$("#calculator-variant").value];
  $("#board-section").hidden = variant.communityCards === 0;
  $("#board-label").textContent = variant.communityCards === 5 ? "COMMUNITY CARDS — FLOP, TURN, RIVER" : "COMMUNITY CARDS";
  $("#board-inputs").innerHTML = Array.from({ length: variant.communityCards }, (_, i) =>
    `<select class="card-select card-entry" aria-label="Community card ${i + 1}">${cardOptions()}</select>`).join("");
  $("#calc-description").textContent = variant.description;
  $("#variant-cards-note").textContent = variant.note;
  $("#calculator-help-text").textContent = $("#calculator-variant").value === "omaha"
    ? "Omaha hands must use exactly two of each player’s four private cards and exactly three of the five community cards."
    : variant.communityCards
      ? "The calculator finds the best five-card hand from each player’s private cards and the community cards."
      : "The calculator compares each player’s best five-card hand from their private cards.";
  const gridColumns = variant.privateCards <= 2
    ? "minmax(105px, 1fr) 73px 73px 32px"
    : `minmax(105px, 1fr) repeat(${variant.privateCards}, 53px) 32px`;
  const minWidth = variant.privateCards > 2
    ? `${105 + variant.privateCards * 53 + 32 + (variant.privateCards + 1) * 8}px`
    : "";
  $("#calc-player-head").style.gridTemplateColumns = gridColumns;
  $("#calc-player-head").style.minWidth = minWidth;
  $("#calc-player-head").innerHTML = `<span>PLAYER</span>${Array.from({ length: variant.privateCards }, (_, i) => `<span>PRIVATE ${i + 1}</span>`).join("")}<span></span>`;
  $("#add-calc-player").disabled = calcPlayers.length >= (variant.maxPlayers || 8);
  renderCalcPlayers();
  $("#calc-result").className = "calc-result";
  $$(".card-entry").forEach(select => select.addEventListener("change", () => updateCardSelection(select)));
}
function updateCardSelection(select) {
  select.classList.toggle("red-suit", select.value.endsWith("H") || select.value.endsWith("D"));
  $("#calc-result").classList.remove("show");
}
function renderCalcPlayers() {
  const variant = POKER_VARIANTS[$("#calculator-variant").value];
  const host = $("#calc-players");
  host.replaceChildren();
  calcPlayers.forEach((player, index) => {
    const row = document.createElement("div");
    row.className = "calc-player";
    row.style.gridTemplateColumns = variant.privateCards <= 2
      ? "minmax(105px, 1fr) 73px 73px 32px"
      : `minmax(105px, 1fr) repeat(${variant.privateCards}, 53px) 32px`;
    row.style.minWidth = variant.privateCards > 2
      ? `${105 + variant.privateCards * 53 + 32 + (variant.privateCards + 1) * 8}px`
      : "";
    row.innerHTML = `<input class="field calc-name" aria-label="Calculator player ${index + 1} name" maxlength="20" value="${escapeHtml(player.name)}">
      ${Array.from({ length: variant.privateCards }, (_, cardIndex) =>
        `<select class="hole-select" aria-label="${escapeHtml(player.name)} private card ${cardIndex + 1}">${cardOptions()}</select>`).join("")}
      <button class="icon-button remove-calc-player" aria-label="Remove player ${index + 1}" ${calcPlayers.length <= 2 ? "disabled" : ""}>×</button>`;
    $(".calc-name", row).addEventListener("input", event => { calcPlayers[index].name = event.target.value; });
    $(".remove-calc-player", row).addEventListener("click", () => {
      if (calcPlayers.length > 2) { calcPlayers.splice(index, 1); renderCalcPlayers(); }
    });
    $$(".hole-select", row).forEach(select => select.addEventListener("change", () => updateCardSelection(select)));
    host.append(row);
  });
  $("#add-calc-player").disabled = calcPlayers.length >= (variant.maxPlayers || 8);
}
$("#add-calc-player").addEventListener("click", () => {
  const maxPlayers = POKER_VARIANTS[$("#calculator-variant").value].maxPlayers || 8;
  if (calcPlayers.length >= maxPlayers) return;
  calcPlayers.push({ name: `Player ${calcPlayers.length + 1}` });
  renderCalcPlayers();
});
$("#calculator-variant").addEventListener("change", renderCardInputs);

function rankFive(cards) {
  const values = cards.map(card => RANKS.indexOf(card.slice(0, -1)) + 2).sort((a, b) => b - a);
  const suits = cards.map(card => card.slice(-1));
  const counts = new Map();
  values.forEach(value => counts.set(value, (counts.get(value) || 0) + 1));
  const groups = Array.from(counts, ([value, count]) => ({ value, count })).sort((a, b) => b.count - a.count || b.value - a.value);
  const flush = suits.every(suit => suit === suits[0]);
  const distinct = Array.from(new Set(values)).sort((a, b) => b - a);
  let straightHigh = 0;
  if (distinct.length === 5) {
    if (distinct[0] - distinct[4] === 4) straightHigh = distinct[0];
    else if (distinct.join(",") === "14,5,4,3,2") straightHigh = 5;
  }
  if (flush && straightHigh) return [8, straightHigh];
  if (groups[0].count === 4) return [7, groups[0].value, groups[1].value];
  if (groups[0].count === 3 && groups[1].count === 2) return [6, groups[0].value, groups[1].value];
  if (flush) return [5, ...values];
  if (straightHigh) return [4, straightHigh];
  if (groups[0].count === 3) return [3, groups[0].value, ...groups.slice(1).map(g => g.value).sort((a, b) => b - a)];
  if (groups[0].count === 2 && groups[1].count === 2) return [2, Math.max(groups[0].value, groups[1].value), Math.min(groups[0].value, groups[1].value), groups[2].value];
  if (groups[0].count === 2) return [1, groups[0].value, ...groups.slice(1).map(g => g.value).sort((a, b) => b - a)];
  return [0, ...values];
}
const HAND_NAMES = ["High card", "One pair", "Two pair", "Three of a kind", "Straight", "Flush", "Full house", "Four of a kind", "Straight flush"];
function compareScores(a, b) {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const difference = (a[i] || 0) - (b[i] || 0);
    if (difference) return difference;
  }
  return 0;
}
function bestHand(cards) {
  let best = null;
  for (let a = 0; a < cards.length - 4; a++) for (let b = a + 1; b < cards.length - 3; b++)
    for (let c = b + 1; c < cards.length - 2; c++) for (let d = c + 1; d < cards.length - 1; d++)
      for (let e = d + 1; e < cards.length; e++) {
        const score = rankFive([cards[a], cards[b], cards[c], cards[d], cards[e]]);
        if (!best || compareScores(score, best) > 0) best = score;
      }
  return best;
}
function bestOmahaHand(privateCards, communityCards) {
  const choose = (cards, count, start = 0, selected = [], result = []) => {
    if (selected.length === count) {
      result.push(selected.slice());
      return result;
    }
    for (let i = start; i <= cards.length - (count - selected.length); i++) {
      selected.push(cards[i]);
      choose(cards, count, i + 1, selected, result);
      selected.pop();
    }
    return result;
  };
  let best = null;
  for (const privateSet of choose(privateCards, 2)) {
    for (const communitySet of choose(communityCards, 3)) {
      const score = rankFive([...privateSet, ...communitySet]);
      if (!best || compareScores(score, best) > 0) best = score;
    }
  }
  return best;
}
function calculateWinner() {
  const result = $("#calc-result");
  result.className = "calc-result";
  const variant = POKER_VARIANTS[$("#calculator-variant").value];
  const board = $$(".card-entry").map(select => select.value);
  const playerRows = $$(".calc-player");
  const hands = playerRows.map((row, index) => ({
    name: $(".calc-name", row).value.trim() || `Player ${index + 1}`,
    cards: $$(".hole-select", row).map(select => select.value)
  }));
  if (variant.maxPlayers && hands.length > variant.maxPlayers) {
    return showCalcError(`A standard deck supports up to ${variant.maxPlayers} players for this variation.`);
  }
  const allCards = [...board, ...hands.flatMap(hand => hand.cards)];
  if (variant.communityCards && board.length !== variant.communityCards) return showCalcError("Choose every community card.");
  if (allCards.some(card => !card)) return showCalcError("Choose every required card for the selected poker variation.");
  if (new Set(allCards).size !== allCards.length) return showCalcError("A card can only be used once. Check for duplicate cards.");
  const scores = hands.map(hand => variant.rule === "omaha"
    ? bestOmahaHand(hand.cards, board)
    : variant.rule === "five" ? rankFive(hand.cards) : bestHand([...board, ...hand.cards]));
  let winningScore = scores[0];
  scores.forEach(score => { if (compareScores(score, winningScore) > 0) winningScore = score; });
  const winners = hands.filter((_, index) => compareScores(scores[index], winningScore) === 0);
  const handName = score => score[0] === 8 && score[1] === 14 ? "Royal flush" : HAND_NAMES[score[0]];
  result.innerHTML = `<strong>${winners.length > 1 ? "It’s a tie!" : `${escapeHtml(winners[0].name)} wins!`}</strong>
    ${winners.map(w => escapeHtml(w.name)).join(" and ")} — ${handName(winningScore)}.
    <div style="margin-top:8px">${hands.map((hand, index) => `<div class="result-row"><span>${escapeHtml(hand.name)}</span><b>${handName(scores[index])}</b></div>`).join("")}</div>`;
  result.className = "calc-result show";
}
function showCalcError(message) {
  const result = $("#calc-result");
  result.textContent = message;
  result.className = "calc-result error show";
}
$("#calculate-winner").addEventListener("click", calculateWinner);
$("#clear-calculator").addEventListener("click", () => {
  $$(".card-entry, .hole-select").forEach(select => { select.value = ""; select.classList.remove("red-suit"); });
  $("#calc-result").className = "calc-result";
});
renderCardInputs();
