/**
 * Aether Chess — Tactical AI Opponent & Position Evaluator
 * Uses Iterative Deepening, Alpha-Beta Pruning, Quiescence Search,
 * Zobrist Transposition Table, MVV-LVA, Killer Moves, and Opening Book.
 */
(function (global) {
  'use strict';

  const { PIECE, WHITE, BLACK, FLAG, PIECE_VALUES, sqToAlg, algToSq } = global.ChessCore;

  // Piece-Square Tables (from White's perspective, index 0 = a8 .. 63 = h1)
  const PST_PAWN = [
     0,  0,  0,  0,  0,  0,  0,  0,
    50, 50, 50, 50, 50, 50, 50, 50,
    10, 10, 20, 30, 30, 20, 10, 10,
     5,  5, 10, 27, 27, 10,  5,  5,
     0,  0,  0, 24, 24,  0,  0,  0,
     5, -5,-10,  0,  0,-10, -5,  5,
     5, 10, 10,-22,-22, 10, 10,  5,
     0,  0,  0,  0,  0,  0,  0,  0
  ];

  const PST_KNIGHT = [
    -50,-40,-30,-30,-30,-30,-40,-50,
    -40,-20,  0,  0,  0,  0,-20,-40,
    -30,  0, 12, 16, 16, 12,  0,-30,
    -30,  5, 16, 22, 22, 16,  5,-30,
    -30,  0, 16, 22, 22, 16,  0,-30,
    -30,  5, 12, 16, 16, 12,  5,-30,
    -40,-20,  0,  5,  5,  0,-20,-40,
    -50,-40,-30,-30,-30,-30,-40,-50
  ];

  const PST_BISHOP = [
    -20,-10,-10,-10,-10,-10,-10,-20,
    -10,  0,  0,  0,  0,  0,  0,-10,
    -10,  0,  8, 12, 12,  8,  0,-10,
    -10,  6,  6, 12, 12,  6,  6,-10,
    -10,  0, 12, 12, 12, 12,  0,-10,
    -10, 10, 10, 10, 10, 10, 10,-10,
    -10,  6,  0,  0,  0,  0,  6,-10,
    -20,-10,-10,-10,-10,-10,-10,-20
  ];

  const PST_ROOK = [
     0,  0,  0,  0,  0,  0,  0,  0,
     8, 14, 14, 14, 14, 14, 14,  8,
    -5,  0,  0,  0,  0,  0,  0, -5,
    -5,  0,  0,  0,  0,  0,  0, -5,
    -5,  0,  0,  0,  0,  0,  0, -5,
    -5,  0,  0,  0,  0,  0,  0, -5,
    -5,  0,  0,  0,  0,  0,  0, -5,
     0,  0,  0,  6,  6,  0,  0,  0
  ];

  const PST_QUEEN = [
    -20,-10,-10, -5, -5,-10,-10,-20,
    -10,  0,  0,  0,  0,  0,  0,-10,
    -10,  0,  5,  5,  5,  5,  0,-10,
     -5,  0,  5,  5,  5,  5,  0, -5,
      0,  0,  5,  5,  5,  5,  0, -5,
    -10,  5,  5,  5,  5,  5,  0,-10,
    -10,  0,  5,  0,  0,  0,  0,-10,
    -20,-10,-10, -5, -5,-10,-10,-20
  ];

  const PST_KING_MID = [
    -30,-40,-40,-50,-50,-40,-40,-30,
    -30,-40,-40,-50,-50,-40,-40,-30,
    -30,-40,-40,-50,-50,-40,-40,-30,
    -30,-40,-40,-50,-50,-40,-40,-30,
    -20,-30,-30,-40,-40,-30,-30,-20,
    -10,-20,-20,-20,-20,-20,-20,-10,
     20, 20,  0,  0,  0,  0, 20, 20,
     20, 32, 10,  0,  0, 10, 32, 20
  ];

  const PST_KING_END = [
    -50,-40,-30,-20,-20,-30,-40,-50,
    -30,-20,-10,  0,  0,-10,-20,-30,
    -30,-10, 20, 30, 30, 20,-10,-30,
    -30,-10, 30, 40, 40, 30,-10,-30,
    -30,-10, 30, 40, 40, 30,-10,-30,
    -30,-10, 20, 30, 30, 20,-10,-30,
    -30,-30,  0,  0,  0,  0,-30,-30,
    -50,-30,-30,-30,-30,-30,-30,-50
  ];

  const PST = [null, PST_PAWN, PST_KNIGHT, PST_BISHOP, PST_ROOK, PST_QUEEN, PST_KING_MID];

  // Compact opening book keyed by move sequence (from-to pairs like "e2e4")
  const OPENING_BOOK = {
    '': ['e2e4', 'd2d4', 'c2c4', 'g1f3'],
    'e2e4': ['e7e5', 'c7c5', 'e7e6', 'c7c6'],
    'd2d4': ['d7d5', 'g8f6', 'e7e6'],
    'c2c4': ['e7e5', 'g8f6', 'c7c5'],
    'g1f3': ['d7d5', 'g8f6', 'c7c5'],
    'e2e4 e7e5': ['g1f3', 'f1c4', 'b1c3'],
    'e2e4 e7e5 g1f3': ['b8c6', 'g8f6'],
    'e2e4 e7e5 g1f3 b8c6': ['f1b5', 'f1c4', 'd2d4'],
    'e2e4 c7c5': ['g1f3', 'b1c3', 'c2c3'],
    'e2e4 c7c5 g1f3': ['d7d6', 'b8c6', 'e7e6'],
    'e2e4 e7e6': ['d2d4'],
    'e2e4 e7e6 d2d4': ['d7d5'],
    'e2e4 c7c6': ['d2d4'],
    'e2e4 c7c6 d2d4': ['d7d5'],
    'd2d4 d7d5': ['c2c4', 'g1f3', 'c1f4'],
    'd2d4 d7d5 c2c4': ['e7e6', 'c7c6', 'd5c4'],
    'd2d4 g8f6': ['c2c4', 'g1f3', 'c1f4'],
    'd2d4 g8f6 c2c4': ['g7g6', 'e7e6', 'c7c5']
  };

  const TT_EXACT = 0;
  const TT_LOWER = 1;
  const TT_UPPER = 2;
  const INF = 1000000;
  const MATE_SCORE = 900000;

  function evaluateBoard(engine) {
    const board = engine.board;
    let score = 0;
    let nonPawnMaterial = 0;
    let wBishops = 0;
    let bBishops = 0;

    for (let sq = 0; sq < 64; sq++) {
      const p = board[sq];
      if (!p) continue;
      const type = Math.abs(p);
      if (type !== PIECE.P && type !== PIECE.K) {
        nonPawnMaterial += PIECE_VALUES[type];
      }
      if (p === PIECE.B) wBishops++;
      else if (p === -PIECE.B) bBishops++;
    }

    const isEndgame = nonPawnMaterial <= 2600;

    for (let sq = 0; sq < 64; sq++) {
      const p = board[sq];
      if (!p) continue;
      const type = Math.abs(p);
      const isWhite = p > 0;
      const pstSq = isWhite ? sq : ((7 - (sq >> 3)) * 8 + (sq & 7));

      let val = PIECE_VALUES[type];
      if (type === PIECE.K) {
        val += isEndgame ? PST_KING_END[pstSq] : PST_KING_MID[pstSq];
      } else {
        val += PST[type][pstSq];
      }

      // Subtle passed pawn bonus
      if (type === PIECE.P) {
        const rank = isWhite ? (7 - (sq >> 3)) : (sq >> 3);
        if (rank >= 4) val += (rank - 3) * 10;
      }

      score += isWhite ? val : -val;
    }

    if (wBishops >= 2) score += 32;
    if (bBishops >= 2) score -= 32;

    // Small tempo bonus
    score += engine.turn === WHITE ? 10 : -10;
    return score * engine.turn;
  }

  class ChessAI {
    constructor() {
      this.tt = new Map();
      this.killers = Array.from({ length: 64 }, () => [null, null]);
      this.nodes = 0;
      this.stopSearch = false;
      this.deadline = 0;
    }

    sameMove(a, b) {
      return a && b && a.from === b.from && a.to === b.to && a.promo === b.promo;
    }

    scoreMoves(moves, ttMove, ply) {
      const k1 = this.killers[ply]?.[0];
      const k2 = this.killers[ply]?.[1];
      for (let i = 0; i < moves.length; i++) {
        const m = moves[i];
        let s = 0;
        if (this.sameMove(m, ttMove)) {
          s = 10000000;
        } else if (m.captured !== 0) {
          // MVV-LVA
          s = 1000000 + PIECE_VALUES[Math.abs(m.captured)] * 10 - PIECE_VALUES[Math.abs(m.piece)];
        } else if (m.promo !== 0) {
          s = 900000 + PIECE_VALUES[Math.abs(m.promo)];
        } else if (this.sameMove(m, k1)) {
          s = 800000;
        } else if (this.sameMove(m, k2)) {
          s = 700000;
        } else {
          // Slight preference for central moves
          const r = m.to >> 3, c = m.to & 7;
          s = 10 - (Math.abs(3.5 - r) + Math.abs(3.5 - c));
        }
        m._score = s;
      }
      moves.sort((a, b) => b._score - a._score);
    }

    quiesce(engine, alpha, beta, qDepth) {
      this.nodes++;
      if ((this.nodes & 2047) === 0 && performance.now() > this.deadline) {
        this.stopSearch = true;
        return alpha;
      }

      const standPat = evaluateBoard(engine);
      if (standPat >= beta) return beta;
      if (alpha < standPat) alpha = standPat;
      if (qDepth <= 0) return alpha;

      const captures = engine.getLegalMoves(true);
      this.scoreMoves(captures, null, 63);

      for (let i = 0; i < captures.length; i++) {
        const m = captures[i];
        engine.makeMoveInternal(m, false);
        const score = -this.quiesce(engine, -beta, -alpha, qDepth - 1);
        engine.unmakeMoveInternal(false);

        if (this.stopSearch) return alpha;
        if (score >= beta) return beta;
        if (score > alpha) alpha = score;
      }
      return alpha;
    }

    alphaBeta(engine, depth, ply, alpha, beta, useQuiescence) {
      this.nodes++;
      if ((this.nodes & 2047) === 0 && performance.now() > this.deadline) {
        this.stopSearch = true;
        return 0;
      }

      // Check repetition draw inside search
      const key = engine.getHashKey();
      if (ply > 0) {
        if ((engine.positionCounts.get(key) || 0) >= 2 || engine.halfMoveClock >= 100) {
          return 0;
        }
      }

      const ttEntry = this.tt.get(key);
      let ttMove = null;
      if (ttEntry && ttEntry.depth >= depth && ply > 0) {
        if (ttEntry.flag === TT_EXACT) return ttEntry.score;
        if (ttEntry.flag === TT_LOWER && ttEntry.score > alpha) alpha = ttEntry.score;
        else if (ttEntry.flag === TT_UPPER && ttEntry.score < beta) beta = ttEntry.score;
        if (alpha >= beta) return ttEntry.score;
      }
      if (ttEntry) ttMove = ttEntry.move;

      if (depth <= 0) {
        return useQuiescence ? this.quiesce(engine, alpha, beta, 4) : evaluateBoard(engine);
      }

      const moves = engine.getLegalMoves(false);
      if (moves.length === 0) {
        if (engine.inCheck(engine.turn)) {
          return -MATE_SCORE + ply;
        }
        return 0; // Stalemate
      }

      // Check extension
      const inCheck = engine.inCheck(engine.turn);
      const ext = inCheck && ply < 10 ? 1 : 0;

      this.scoreMoves(moves, ttMove, ply);

      const origAlpha = alpha;
      let bestMove = moves[0];
      let bestScore = -INF;

      for (let i = 0; i < moves.length; i++) {
        const m = moves[i];
        engine.makeMoveInternal(m, true);
        const score = -this.alphaBeta(engine, depth - 1 + ext, ply + 1, -beta, -alpha, useQuiescence);
        engine.unmakeMoveInternal(true);

        if (this.stopSearch) return 0;

        if (score > bestScore) {
          bestScore = score;
          bestMove = m;
        }
        if (score > alpha) {
          alpha = score;
        }
        if (alpha >= beta) {
          if (m.captured === 0 && ply < 63) {
            this.killers[ply][1] = this.killers[ply][0];
            this.killers[ply][0] = m;
          }
          break;
        }
      }

      let flag = TT_EXACT;
      if (bestScore <= origAlpha) flag = TT_UPPER;
      else if (bestScore >= beta) flag = TT_LOWER;

      if (this.tt.size > 120000) this.tt.clear();
      this.tt.set(key, { depth, score: bestScore, flag, move: bestMove });

      return bestScore;
    }

    tryBookMove(engine) {
      if (engine.history.length > 6) return null;
      const line = engine.history.map((h) => sqToAlg(h.move.from) + sqToAlg(h.move.to)).join(' ');
      const candidates = OPENING_BOOK[line];
      if (!candidates || candidates.length === 0) return null;
      const pick = candidates[Math.floor(Math.random() * candidates.length)];
      const from = algToSq(pick.slice(0, 2));
      const to = algToSq(pick.slice(2, 4));
      return engine.getLegalMoves().find((m) => m.from === from && m.to === to) || null;
    }

    /**
     * Find best move asynchronously (yielding between iterative deepening steps).
     * level: 1 (Novice), 2 (Club), 3 (Master), 4 (Grandmaster)
     */
    async findBestMove(sourceEngine, level = 3) {
      const engine = sourceEngine.clone();
      const legal = engine.getLegalMoves();
      if (legal.length === 0) return null;
      if (legal.length === 1) {
        return { move: legal[0], scoreWhiteCp: evaluateBoard(engine) * engine.turn, depth: 1 };
      }

      // Opening book for levels 2-4 (and 50% chance at level 1)
      if (level >= 2 || Math.random() < 0.5) {
        const bookMove = this.tryBookMove(engine);
        if (bookMove) {
          await new Promise((r) => setTimeout(r, 180));
          return { move: bookMove, scoreWhiteCp: 15, depth: 0, book: true };
        }
      }

      const cfg = {
        1: { maxDepth: 2, timeMs: 180, quiesce: false, noise: 90 },
        2: { maxDepth: 3, timeMs: 320, quiesce: true, noise: 22 },
        3: { maxDepth: 4, timeMs: 550, quiesce: true, noise: 0 },
        4: { maxDepth: 6, timeMs: 950, quiesce: true, noise: 0 }
      }[level] || { maxDepth: 4, timeMs: 550, quiesce: true, noise: 0 };

      this.nodes = 0;
      this.stopSearch = false;
      this.deadline = performance.now() + cfg.timeMs;
      this.killers.forEach((k) => { k[0] = null; k[1] = null; });

      let bestMove = legal[0];
      let bestScore = 0;
      let completedDepth = 0;

      for (let d = 1; d <= cfg.maxDepth; d++) {
        // Yield briefly so animations stay 60fps
        await new Promise((r) => setTimeout(r, 0));
        if (performance.now() > this.deadline && d > 1) break;

        let alpha = -INF;
        let beta = INF;
        let iterBest = null;
        let iterBestScore = -INF;

        this.scoreMoves(legal, bestMove, 0);

        for (let i = 0; i < legal.length; i++) {
          const m = legal[i];
          engine.makeMoveInternal(m, true);
          const score = -this.alphaBeta(engine, d - 1, 1, -beta, -alpha, cfg.quiesce);
          engine.unmakeMoveInternal(true);

          if (this.stopSearch) break;

          // Optional small noise at lower levels for variety & human-like fallibility
          const noisyScore = cfg.noise > 0 && d === cfg.maxDepth
            ? score + (Math.random() * cfg.noise * 2 - cfg.noise)
            : score;

          if (noisyScore > iterBestScore) {
            iterBestScore = noisyScore;
            iterBest = m;
          }
          if (score > alpha) alpha = score;
        }

        if (!this.stopSearch && iterBest) {
          bestMove = iterBest;
          bestScore = iterBestScore;
          completedDepth = d;
          if (Math.abs(bestScore) > MATE_SCORE - 100) break;
        } else {
          break;
        }
      }

      return {
        move: bestMove,
        scoreWhiteCp: bestScore * engine.turn,
        depth: completedDepth,
        nodes: this.nodes
      };
    }

    /**
     * Quick static + shallow search evaluation for the live Evaluation Bar.
     */
    async evaluateForBar(sourceEngine) {
      const engine = sourceEngine.clone();
      const status = engine.getGameStatus();
      if (status.over) {
        if (status.reason === 'checkmate') {
          return { type: 'mate', value: status.winner === WHITE ? 1 : -1, cp: status.winner * 10000 };
        }
        return { type: 'cp', value: 0, cp: 0 };
      }

      this.nodes = 0;
      this.stopSearch = false;
      this.deadline = performance.now() + 90;
      const score = this.alphaBeta(engine, 2, 0, -INF, INF, true);
      const whiteScore = score * engine.turn;

      if (Math.abs(whiteScore) > MATE_SCORE - 200) {
        const pliesToMate = Math.max(1, MATE_SCORE - Math.abs(whiteScore));
        const movesToMate = Math.ceil(pliesToMate / 2);
        return { type: 'mate', value: whiteScore > 0 ? movesToMate : -movesToMate, cp: whiteScore > 0 ? 5000 : -5000 };
      }

      return { type: 'cp', value: whiteScore, cp: whiteScore };
    }
  }

  global.ChessAI = ChessAI;
})(window);
