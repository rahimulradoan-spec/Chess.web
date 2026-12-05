/**
 * Aether Chess — Complete Chess Rules & State Engine
 * Coordinates: 0..63 where 0 = a8 (row 0, col 0) and 63 = h1 (row 7, col 7).
 * Pieces: positive = White (1..6), negative = Black (-1..-6), 0 = Empty.
 */
(function (global) {
  'use strict';

  const PIECE = {
    EMPTY: 0,
    P: 1,
    N: 2,
    B: 3,
    R: 4,
    Q: 5,
    K: 6
  };

  const WHITE = 1;
  const BLACK = -1;

  const CASTLE = {
    WK: 1,
    WQ: 2,
    BK: 4,
    BQ: 8
  };

  const FLAG = {
    NONE: 0,
    DOUBLE_PUSH: 1,
    EN_PASSANT: 2,
    CASTLE_K: 4,
    CASTLE_Q: 8,
    PROMO: 16
  };

  const PIECE_CHARS = ['', 'P', 'N', 'B', 'R', 'Q', 'K'];
  const PIECE_VALUES = [0, 100, 320, 330, 500, 900, 20000];
  const MATERIAL_DISPLAY = [0, 1, 3, 3, 5, 9, 0];

  const KNIGHT_DELTAS = [
    [-2, -1], [-2, 1], [-1, -2], [-1, 2],
    [1, -2], [1, 2], [2, -1], [2, 1]
  ];
  const BISHOP_DELTAS = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  const ROOK_DELTAS = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  const QUEEN_DELTAS = [...BISHOP_DELTAS, ...ROOK_DELTAS];

  // Deterministic 32-bit xorshift PRNG for Zobrist hashing
  const ZOBRIST = (() => {
    let seed = 0x9e3779b9;
    function rand32() {
      seed ^= seed << 13;
      seed ^= seed >>> 17;
      seed ^= seed << 5;
      return seed >>> 0;
    }
    const pieces = new Uint32Array(13 * 64 * 2); // 2x 32-bit = 64-bit split [hi, lo]
    for (let i = 0; i < pieces.length; i++) pieces[i] = rand32();
    const side = [rand32(), rand32()];
    const castling = new Uint32Array(16 * 2);
    for (let i = 0; i < castling.length; i++) castling[i] = rand32();
    const epFile = new Uint32Array(8 * 2);
    for (let i = 0; i < epFile.length; i++) epFile[i] = rand32();
    return { pieces, side, castling, epFile };
  })();

  function pieceIndex(p) {
    // Map -6..6 -> 0..12
    return p + 6;
  }

  function sqToAlg(sq) {
    if (sq < 0 || sq > 63) return '-';
    const file = String.fromCharCode(97 + (sq & 7));
    const rank = String(8 - (sq >> 3));
    return file + rank;
  }

  function algToSq(alg) {
    if (!alg || alg.length < 2) return -1;
    const f = alg.charCodeAt(0) - 97;
    const r = 8 - parseInt(alg[1], 10);
    if (f < 0 || f > 7 || r < 0 || r > 7) return -1;
    return r * 8 + f;
  }

  function pieceCode(p) {
    if (!p) return '';
    const color = p > 0 ? 'w' : 'b';
    return color + PIECE_CHARS[Math.abs(p)];
  }

  class ChessEngine {
    constructor(fen) {
      this.board = new Int8Array(64);
      this.turn = WHITE;
      this.castling = 0;
      this.epSquare = -1;
      this.halfMoveClock = 0;
      this.fullMoveNumber = 1;
      this.history = [];
      this.sanHistory = [];
      this.positionCounts = new Map();
      this.hashHi = 0;
      this.hashLo = 0;
      this.kingSq = { [WHITE]: 60, [BLACK]: 4 };
      this.loadFEN(fen || ChessEngine.START_FEN);
    }

    static get START_FEN() {
      return 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    }

    clone() {
      const copy = new ChessEngine(this.toFEN());
      copy.sanHistory = this.sanHistory.slice();
      copy.positionCounts = new Map(this.positionCounts);
      return copy;
    }

    loadFEN(fen) {
      const parts = fen.trim().split(/\s+/);
      const rows = parts[0].split('/');
      if (rows.length !== 8) throw new Error('Invalid FEN board');

      this.board.fill(0);
      this.history = [];
      this.sanHistory = [];
      this.positionCounts.clear();

      const charMap = {
        p: -PIECE.P, n: -PIECE.N, b: -PIECE.B, r: -PIECE.R, q: -PIECE.Q, k: -PIECE.K,
        P: PIECE.P, N: PIECE.N, B: PIECE.B, R: PIECE.R, Q: PIECE.Q, K: PIECE.K
      };

      for (let r = 0; r < 8; r++) {
        let c = 0;
        for (const ch of rows[r]) {
          if (ch >= '1' && ch <= '8') {
            c += parseInt(ch, 10);
          } else if (charMap[ch] !== undefined) {
            const sq = r * 8 + c;
            const p = charMap[ch];
            this.board[sq] = p;
            if (p === PIECE.K) this.kingSq[WHITE] = sq;
            else if (p === -PIECE.K) this.kingSq[BLACK] = sq;
            c++;
          }
        }
      }

      this.turn = (parts[1] || 'w') === 'w' ? WHITE : BLACK;
      const castStr = parts[2] || '-';
      this.castling = 0;
      if (castStr.includes('K')) this.castling |= CASTLE.WK;
      if (castStr.includes('Q')) this.castling |= CASTLE.WQ;
      if (castStr.includes('k')) this.castling |= CASTLE.BK;
      if (castStr.includes('q')) this.castling |= CASTLE.BQ;

      this.epSquare = parts[3] && parts[3] !== '-' ? algToSq(parts[3]) : -1;
      this.halfMoveClock = parts[4] ? parseInt(parts[4], 10) || 0 : 0;
      this.fullMoveNumber = parts[5] ? parseInt(parts[5], 10) || 1 : 1;

      this.recomputeHash();
      this.recordPosition(1);
    }

    toFEN() {
      const charMap = {
        [-6]: 'k', [-5]: 'q', [-4]: 'r', [-3]: 'b', [-2]: 'n', [-1]: 'p',
        1: 'P', 2: 'N', 3: 'B', 4: 'R', 5: 'Q', 6: 'K'
      };
      let boardStr = '';
      for (let r = 0; r < 8; r++) {
        let empty = 0;
        for (let c = 0; c < 8; c++) {
          const p = this.board[r * 8 + c];
          if (!p) {
            empty++;
          } else {
            if (empty) { boardStr += empty; empty = 0; }
            boardStr += charMap[p];
          }
        }
        if (empty) boardStr += empty;
        if (r < 7) boardStr += '/';
      }
      let castStr = '';
      if (this.castling & CASTLE.WK) castStr += 'K';
      if (this.castling & CASTLE.WQ) castStr += 'Q';
      if (this.castling & CASTLE.BK) castStr += 'k';
      if (this.castling & CASTLE.BQ) castStr += 'q';
      if (!castStr) castStr = '-';

      return [
        boardStr,
        this.turn === WHITE ? 'w' : 'b',
        castStr,
        this.epSquare >= 0 ? sqToAlg(this.epSquare) : '-',
        this.halfMoveClock,
        this.fullMoveNumber
      ].join(' ');
    }

    recomputeHash() {
      let hi = 0;
      let lo = 0;
      for (let sq = 0; sq < 64; sq++) {
        const p = this.board[sq];
        if (p !== 0) {
          const idx = (pieceIndex(p) * 64 + sq) * 2;
          hi ^= ZOBRIST.pieces[idx];
          lo ^= ZOBRIST.pieces[idx + 1];
        }
      }
      if (this.turn === BLACK) {
        hi ^= ZOBRIST.side[0];
        lo ^= ZOBRIST.side[1];
      }
      hi ^= ZOBRIST.castling[this.castling * 2];
      lo ^= ZOBRIST.castling[this.castling * 2 + 1];
      if (this.epSquare >= 0) {
        const f = this.epSquare & 7;
        hi ^= ZOBRIST.epFile[f * 2];
        lo ^= ZOBRIST.epFile[f * 2 + 1];
      }
      this.hashHi = hi >>> 0;
      this.hashLo = lo >>> 0;
    }

    getHashKey() {
      return `${this.hashHi.toString(16)}_${this.hashLo.toString(16)}`;
    }

    recordPosition(delta) {
      const key = this.getHashKey();
      const next = (this.positionCounts.get(key) || 0) + delta;
      if (next <= 0) this.positionCounts.delete(key);
      else this.positionCounts.set(key, next);
    }

    isSquareAttacked(sq, byColor) {
      const r = sq >> 3;
      const c = sq & 7;
      const board = this.board;

      // Pawn attacks (from target square backwards)
      const pawnDir = byColor === WHITE ? 1 : -1;
      const pr = r + pawnDir;
      if (pr >= 0 && pr < 8) {
        const enemyPawn = byColor * PIECE.P;
        if (c > 0 && board[pr * 8 + c - 1] === enemyPawn) return true;
        if (c < 7 && board[pr * 8 + c + 1] === enemyPawn) return true;
      }

      // Knight attacks
      const enemyKnight = byColor * PIECE.N;
      for (let i = 0; i < 8; i++) {
        const nr = r + KNIGHT_DELTAS[i][0];
        const nc = c + KNIGHT_DELTAS[i][1];
        if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
          if (board[nr * 8 + nc] === enemyKnight) return true;
        }
      }

      // King attacks
      const enemyKing = byColor * PIECE.K;
      for (let i = 0; i < 8; i++) {
        const kr = r + QUEEN_DELTAS[i][0];
        const kc = c + QUEEN_DELTAS[i][1];
        if (kr >= 0 && kr < 8 && kc >= 0 && kc < 8) {
          if (board[kr * 8 + kc] === enemyKing) return true;
        }
      }

      // Diagonal sliders (Bishop / Queen)
      const enemyB = byColor * PIECE.B;
      const enemyQ = byColor * PIECE.Q;
      for (let i = 0; i < 4; i++) {
        const dr = BISHOP_DELTAS[i][0];
        const dc = BISHOP_DELTAS[i][1];
        let sr = r + dr;
        let sc = c + dc;
        while (sr >= 0 && sr < 8 && sc >= 0 && sc < 8) {
          const p = board[sr * 8 + sc];
          if (p !== 0) {
            if (p === enemyB || p === enemyQ) return true;
            break;
          }
          sr += dr;
          sc += dc;
        }
      }

      // Orthogonal sliders (Rook / Queen)
      const enemyR = byColor * PIECE.R;
      for (let i = 0; i < 4; i++) {
        const dr = ROOK_DELTAS[i][0];
        const dc = ROOK_DELTAS[i][1];
        let sr = r + dr;
        let sc = c + dc;
        while (sr >= 0 && sr < 8 && sc >= 0 && sc < 8) {
          const p = board[sr * 8 + sc];
          if (p !== 0) {
            if (p === enemyR || p === enemyQ) return true;
            break;
          }
          sr += dr;
          sc += dc;
        }
      }

      return false;
    }

    getAttackingSquares(sq, byColor) {
      const attackers = [];
      const r = sq >> 3;
      const c = sq & 7;
      const board = this.board;

      const pawnDir = byColor === WHITE ? 1 : -1;
      const pr = r + pawnDir;
      if (pr >= 0 && pr < 8) {
        const ep = byColor * PIECE.P;
        if (c > 0 && board[pr * 8 + c - 1] === ep) attackers.push(pr * 8 + c - 1);
        if (c < 7 && board[pr * 8 + c + 1] === ep) attackers.push(pr * 8 + c + 1);
      }
      const en = byColor * PIECE.N;
      for (const [dr, dc] of KNIGHT_DELTAS) {
        const nr = r + dr, nc = c + dc;
        if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && board[nr * 8 + nc] === en) {
          attackers.push(nr * 8 + nc);
        }
      }
      const eb = byColor * PIECE.B, eq = byColor * PIECE.Q;
      for (const [dr, dc] of BISHOP_DELTAS) {
        let sr = r + dr, sc = c + dc;
        while (sr >= 0 && sr < 8 && sc >= 0 && sc < 8) {
          const p = board[sr * 8 + sc];
          if (p !== 0) {
            if (p === eb || p === eq) attackers.push(sr * 8 + sc);
            break;
          }
          sr += dr; sc += dc;
        }
      }
      const er = byColor * PIECE.R;
      for (const [dr, dc] of ROOK_DELTAS) {
        let sr = r + dr, sc = c + dc;
        while (sr >= 0 && sr < 8 && sc >= 0 && sc < 8) {
          const p = board[sr * 8 + sc];
          if (p !== 0) {
            if (p === er || p === eq) attackers.push(sr * 8 + sc);
            break;
          }
          sr += dr; sc += dc;
        }
      }
      return attackers;
    }

    inCheck(color = this.turn) {
      return this.isSquareAttacked(this.kingSq[color], -color);
    }

    generatePseudoMoves(capturesOnly = false) {
      const moves = [];
      const turn = this.turn;
      const board = this.board;

      for (let sq = 0; sq < 64; sq++) {
        const p = board[sq];
        if (p * turn <= 0) continue;

        const type = Math.abs(p);
        const r = sq >> 3;
        const c = sq & 7;

        if (type === PIECE.P) {
          const dir = turn === WHITE ? -1 : 1;
          const startRow = turn === WHITE ? 6 : 1;
          const promoRow = turn === WHITE ? 0 : 7;
          const fwdRow = r + dir;

          if (!capturesOnly && fwdRow >= 0 && fwdRow < 8) {
            const fwdSq = fwdRow * 8 + c;
            if (board[fwdSq] === 0) {
              if (fwdRow === promoRow) {
                for (const pr of [PIECE.Q, PIECE.R, PIECE.B, PIECE.N]) {
                  moves.push({ from: sq, to: fwdSq, piece: p, captured: 0, promo: turn * pr, flags: FLAG.PROMO });
                }
              } else {
                moves.push({ from: sq, to: fwdSq, piece: p, captured: 0, promo: 0, flags: FLAG.NONE });
                if (r === startRow) {
                  const dblSq = (r + dir * 2) * 8 + c;
                  if (board[dblSq] === 0) {
                    moves.push({ from: sq, to: dblSq, piece: p, captured: 0, promo: 0, flags: FLAG.DOUBLE_PUSH });
                  }
                }
              }
            }
          }

          // Pawn captures
          if (fwdRow >= 0 && fwdRow < 8) {
            for (const dc of [-1, 1]) {
              const nc = c + dc;
              if (nc < 0 || nc > 7) continue;
              const capSq = fwdRow * 8 + nc;
              const target = board[capSq];
              if (target * turn < 0) {
                if (fwdRow === promoRow) {
                  for (const pr of [PIECE.Q, PIECE.R, PIECE.B, PIECE.N]) {
                    moves.push({ from: sq, to: capSq, piece: p, captured: target, promo: turn * pr, flags: FLAG.PROMO });
                  }
                } else {
                  moves.push({ from: sq, to: capSq, piece: p, captured: target, promo: 0, flags: FLAG.NONE });
                }
              } else if (capSq === this.epSquare) {
                const epVictim = board[r * 8 + nc];
                moves.push({ from: sq, to: capSq, piece: p, captured: epVictim, promo: 0, flags: FLAG.EN_PASSANT });
              }
            }
          }
        } else if (type === PIECE.N) {
          for (let i = 0; i < 8; i++) {
            const nr = r + KNIGHT_DELTAS[i][0];
            const nc = c + KNIGHT_DELTAS[i][1];
            if (nr < 0 || nr > 7 || nc < 0 || nc > 7) continue;
            const to = nr * 8 + nc;
            const target = board[to];
            if (target * turn > 0) continue;
            if (capturesOnly && target === 0) continue;
            moves.push({ from: sq, to, piece: p, captured: target, promo: 0, flags: FLAG.NONE });
          }
        } else if (type === PIECE.B || type === PIECE.R || type === PIECE.Q) {
          const deltas = type === PIECE.B ? BISHOP_DELTAS : type === PIECE.R ? ROOK_DELTAS : QUEEN_DELTAS;
          for (let i = 0; i < deltas.length; i++) {
            const dr = deltas[i][0];
            const dc = deltas[i][1];
            let sr = r + dr;
            let sc = c + dc;
            while (sr >= 0 && sr < 8 && sc >= 0 && sc < 8) {
              const to = sr * 8 + sc;
              const target = board[to];
              if (target === 0) {
                if (!capturesOnly) {
                  moves.push({ from: sq, to, piece: p, captured: 0, promo: 0, flags: FLAG.NONE });
                }
              } else {
                if (target * turn < 0) {
                  moves.push({ from: sq, to, piece: p, captured: target, promo: 0, flags: FLAG.NONE });
                }
                break;
              }
              sr += dr;
              sc += dc;
            }
          }
        } else if (type === PIECE.K) {
          for (let i = 0; i < 8; i++) {
            const nr = r + QUEEN_DELTAS[i][0];
            const nc = c + QUEEN_DELTAS[i][1];
            if (nr < 0 || nr > 7 || nc < 0 || nc > 7) continue;
            const to = nr * 8 + nc;
            const target = board[to];
            if (target * turn > 0) continue;
            if (capturesOnly && target === 0) continue;
            moves.push({ from: sq, to, piece: p, captured: target, promo: 0, flags: FLAG.NONE });
          }

          // Castling
          if (!capturesOnly) {
            if (turn === WHITE && sq === 60) {
              if ((this.castling & CASTLE.WK) && board[61] === 0 && board[62] === 0 && board[63] === PIECE.R) {
                if (!this.isSquareAttacked(60, BLACK) && !this.isSquareAttacked(61, BLACK) && !this.isSquareAttacked(62, BLACK)) {
                  moves.push({ from: 60, to: 62, piece: p, captured: 0, promo: 0, flags: FLAG.CASTLE_K });
                }
              }
              if ((this.castling & CASTLE.WQ) && board[59] === 0 && board[58] === 0 && board[57] === 0 && board[56] === PIECE.R) {
                if (!this.isSquareAttacked(60, BLACK) && !this.isSquareAttacked(59, BLACK) && !this.isSquareAttacked(58, BLACK)) {
                  moves.push({ from: 60, to: 58, piece: p, captured: 0, promo: 0, flags: FLAG.CASTLE_Q });
                }
              }
            } else if (turn === BLACK && sq === 4) {
              if ((this.castling & CASTLE.BK) && board[5] === 0 && board[6] === 0 && board[7] === -PIECE.R) {
                if (!this.isSquareAttacked(4, WHITE) && !this.isSquareAttacked(5, WHITE) && !this.isSquareAttacked(6, WHITE)) {
                  moves.push({ from: 4, to: 6, piece: p, captured: 0, promo: 0, flags: FLAG.CASTLE_K });
                }
              }
              if ((this.castling & CASTLE.BQ) && board[3] === 0 && board[2] === 0 && board[1] === 0 && board[0] === -PIECE.R) {
                if (!this.isSquareAttacked(4, WHITE) && !this.isSquareAttacked(3, WHITE) && !this.isSquareAttacked(2, WHITE)) {
                  moves.push({ from: 4, to: 2, piece: p, captured: 0, promo: 0, flags: FLAG.CASTLE_Q });
                }
              }
            }
          }
        }
      }

      return moves;
    }

    makeMoveInternal(move, trackRepetition = false) {
      const { from, to, piece, captured, promo, flags } = move;
      const board = this.board;
      const turn = this.turn;

      this.history.push({
        move,
        castling: this.castling,
        epSquare: this.epSquare,
        halfMoveClock: this.halfMoveClock,
        fullMoveNumber: this.fullMoveNumber,
        hashHi: this.hashHi,
        hashLo: this.hashLo,
        kingW: this.kingSq[WHITE],
        kingB: this.kingSq[BLACK]
      });

      // Remove old castling & ep from hash
      let hi = this.hashHi ^ ZOBRIST.castling[this.castling * 2];
      let lo = this.hashLo ^ ZOBRIST.castling[this.castling * 2 + 1];
      if (this.epSquare >= 0) {
        const f = this.epSquare & 7;
        hi ^= ZOBRIST.epFile[f * 2];
        lo ^= ZOBRIST.epFile[f * 2 + 1];
      }

      // Remove moving piece from `from`
      let idx = (pieceIndex(piece) * 64 + from) * 2;
      hi ^= ZOBRIST.pieces[idx];
      lo ^= ZOBRIST.pieces[idx + 1];
      board[from] = 0;

      // Remove captured piece
      if (flags & FLAG.EN_PASSANT) {
        const capSq = (from & 56) + (to & 7);
        const capP = board[capSq];
        idx = (pieceIndex(capP) * 64 + capSq) * 2;
        hi ^= ZOBRIST.pieces[idx];
        lo ^= ZOBRIST.pieces[idx + 1];
        board[capSq] = 0;
      } else if (captured !== 0) {
        idx = (pieceIndex(captured) * 64 + to) * 2;
        hi ^= ZOBRIST.pieces[idx];
        lo ^= ZOBRIST.pieces[idx + 1];
      }

      // Place piece at `to`
      const placed = promo !== 0 ? promo : piece;
      board[to] = placed;
      idx = (pieceIndex(placed) * 64 + to) * 2;
      hi ^= ZOBRIST.pieces[idx];
      lo ^= ZOBRIST.pieces[idx + 1];

      // Update king location
      if (Math.abs(piece) === PIECE.K) {
        this.kingSq[turn] = to;
      }

      // Handle Rook movement during castling
      if (flags & FLAG.CASTLE_K) {
        const rFrom = turn === WHITE ? 63 : 7;
        const rTo = turn === WHITE ? 61 : 5;
        const rook = board[rFrom];
        board[rFrom] = 0;
        board[rTo] = rook;
        let rIdx = (pieceIndex(rook) * 64 + rFrom) * 2;
        hi ^= ZOBRIST.pieces[rIdx];
        lo ^= ZOBRIST.pieces[rIdx + 1];
        rIdx = (pieceIndex(rook) * 64 + rTo) * 2;
        hi ^= ZOBRIST.pieces[rIdx];
        lo ^= ZOBRIST.pieces[rIdx + 1];
      } else if (flags & FLAG.CASTLE_Q) {
        const rFrom = turn === WHITE ? 56 : 0;
        const rTo = turn === WHITE ? 59 : 3;
        const rook = board[rFrom];
        board[rFrom] = 0;
        board[rTo] = rook;
        let rIdx = (pieceIndex(rook) * 64 + rFrom) * 2;
        hi ^= ZOBRIST.pieces[rIdx];
        lo ^= ZOBRIST.pieces[rIdx + 1];
        rIdx = (pieceIndex(rook) * 64 + rTo) * 2;
        hi ^= ZOBRIST.pieces[rIdx];
        lo ^= ZOBRIST.pieces[rIdx + 1];
      }

      // Update castling rights
      if (from === 60 || to === 60) this.castling &= ~(CASTLE.WK | CASTLE.WQ);
      if (from === 4 || to === 4) this.castling &= ~(CASTLE.BK | CASTLE.BQ);
      if (from === 63 || to === 63) this.castling &= ~CASTLE.WK;
      if (from === 56 || to === 56) this.castling &= ~CASTLE.WQ;
      if (from === 7 || to === 7) this.castling &= ~CASTLE.BK;
      if (from === 0 || to === 0) this.castling &= ~CASTLE.BQ;

      // Update en passant target
      if (flags & FLAG.DOUBLE_PUSH) {
        this.epSquare = (from + to) >> 1;
      } else {
        this.epSquare = -1;
      }

      // Update clocks
      if (Math.abs(piece) === PIECE.P || captured !== 0) {
        this.halfMoveClock = 0;
      } else {
        this.halfMoveClock++;
      }
      if (turn === BLACK) this.fullMoveNumber++;

      this.turn = -turn;

      // Add new castling, ep, side to hash
      hi ^= ZOBRIST.castling[this.castling * 2];
      lo ^= ZOBRIST.castling[this.castling * 2 + 1];
      if (this.epSquare >= 0) {
        const f = this.epSquare & 7;
        hi ^= ZOBRIST.epFile[f * 2];
        lo ^= ZOBRIST.epFile[f * 2 + 1];
      }
      hi ^= ZOBRIST.side[0];
      lo ^= ZOBRIST.side[1];

      this.hashHi = hi >>> 0;
      this.hashLo = lo >>> 0;

      if (trackRepetition) this.recordPosition(1);
    }

    unmakeMoveInternal(trackRepetition = false) {
      if (this.history.length === 0) return null;
      if (trackRepetition) this.recordPosition(-1);

      const prev = this.history.pop();
      const { move } = prev;
      const { from, to, piece, captured, flags } = move;
      const board = this.board;
      const movedColor = -this.turn;

      this.turn = movedColor;
      this.castling = prev.castling;
      this.epSquare = prev.epSquare;
      this.halfMoveClock = prev.halfMoveClock;
      this.fullMoveNumber = prev.fullMoveNumber;
      this.hashHi = prev.hashHi;
      this.hashLo = prev.hashLo;
      this.kingSq[WHITE] = prev.kingW;
      this.kingSq[BLACK] = prev.kingB;

      board[from] = piece;
      if (flags & FLAG.EN_PASSANT) {
        board[to] = 0;
        const capSq = (from & 56) + (to & 7);
        board[capSq] = captured;
      } else {
        board[to] = captured;
      }

      if (flags & FLAG.CASTLE_K) {
        const rFrom = movedColor === WHITE ? 63 : 7;
        const rTo = movedColor === WHITE ? 61 : 5;
        board[rFrom] = board[rTo];
        board[rTo] = 0;
      } else if (flags & FLAG.CASTLE_Q) {
        const rFrom = movedColor === WHITE ? 56 : 0;
        const rTo = movedColor === WHITE ? 59 : 3;
        board[rFrom] = board[rTo];
        board[rTo] = 0;
      }

      return move;
    }

    getLegalMoves(capturesOnly = false) {
      const pseudo = this.generatePseudoMoves(capturesOnly);
      const legal = [];
      const mover = this.turn;
      for (let i = 0; i < pseudo.length; i++) {
        const m = pseudo[i];
        this.makeMoveInternal(m, false);
        const kingInCheck = this.isSquareAttacked(this.kingSq[mover], -mover);
        this.unmakeMoveInternal(false);
        if (!kingInCheck) legal.push(m);
      }
      return legal;
    }

    getLegalMovesFrom(sq) {
      return this.getLegalMoves().filter((m) => m.from === sq);
    }

    formatSAN(move, legalMovesBefore) {
      if (move.flags & FLAG.CASTLE_K) return 'O-O';
      if (move.flags & FLAG.CASTLE_Q) return 'O-O-O';

      const type = Math.abs(move.piece);
      const toAlg = sqToAlg(move.to);
      const fromAlg = sqToAlg(move.from);
      let san = '';

      if (type === PIECE.P) {
        if (move.captured !== 0) {
          san += fromAlg[0] + 'x' + toAlg;
        } else {
          san += toAlg;
        }
        if (move.promo !== 0) {
          san += '=' + PIECE_CHARS[Math.abs(move.promo)];
        }
      } else {
        san += PIECE_CHARS[type];
        const ambiguous = legalMovesBefore.filter(
          (m) => m.to === move.to && m.from !== move.from && m.piece === move.piece
        );
        if (ambiguous.length > 0) {
          const sameFile = ambiguous.some((m) => (m.from & 7) === (move.from & 7));
          const sameRank = ambiguous.some((m) => (m.from >> 3) === (move.from >> 3));
          if (!sameFile) san += fromAlg[0];
          else if (!sameRank) san += fromAlg[1];
          else san += fromAlg;
        }
        if (move.captured !== 0) san += 'x';
        san += toAlg;
      }

      return san;
    }

    makeMove(from, to, promoType = 0) {
      const legal = this.getLegalMoves();
      const promoSigned = promoType ? this.turn * promoType : 0;
      const move = legal.find(
        (m) => m.from === from && m.to === to && (m.promo === 0 || m.promo === promoSigned || (promoType === 0 && Math.abs(m.promo) === PIECE.Q))
      );
      if (!move) return null;

      let san = this.formatSAN(move, legal);
      this.makeMoveInternal(move, true);

      const inCheckNow = this.inCheck(this.turn);
      const nextLegal = this.getLegalMoves();
      if (inCheckNow) {
        san += nextLegal.length === 0 ? '#' : '+';
      }

      this.sanHistory.push(san);
      return {
        move,
        san,
        inCheck: inCheckNow,
        checkmate: inCheckNow && nextLegal.length === 0,
        stalemate: !inCheckNow && nextLegal.length === 0,
        fen: this.toFEN()
      };
    }

    undoMove() {
      if (this.history.length === 0) return null;
      this.sanHistory.pop();
      return this.unmakeMoveInternal(true);
    }

    isInsufficientMaterial() {
      const pieces = [];
      for (let sq = 0; sq < 64; sq++) {
        const p = this.board[sq];
        if (p !== 0 && Math.abs(p) !== PIECE.K) {
          pieces.push({ p, sq });
        }
      }
      if (pieces.length === 0) return true; // K vs K
      if (pieces.length === 1) {
        const t = Math.abs(pieces[0].p);
        return t === PIECE.N || t === PIECE.B;
      }
      if (pieces.length === 2) {
        const [a, b] = pieces;
        if (Math.abs(a.p) === PIECE.B && Math.abs(b.p) === PIECE.B && a.p * b.p < 0) {
          const sqColorA = ((a.sq >> 3) + (a.sq & 7)) & 1;
          const sqColorB = ((b.sq >> 3) + (b.sq & 7)) & 1;
          return sqColorA === sqColorB;
        }
      }
      return false;
    }

    getGameStatus() {
      const inCheckNow = this.inCheck(this.turn);
      const legal = this.getLegalMoves();
      const checkSquare = inCheckNow ? this.kingSq[this.turn] : -1;

      if (legal.length === 0) {
        if (inCheckNow) {
          return {
            over: true,
            reason: 'checkmate',
            winner: -this.turn,
            inCheck: true,
            checkSquare,
            attackers: this.getAttackingSquares(checkSquare, -this.turn)
          };
        }
        return {
          over: true,
          reason: 'stalemate',
          winner: 0,
          inCheck: false,
          checkSquare: -1,
          attackers: []
        };
      }

      const repCount = this.positionCounts.get(this.getHashKey()) || 0;
      if (repCount >= 3) {
        return {
          over: true,
          reason: 'repetition',
          winner: 0,
          inCheck: inCheckNow,
          checkSquare,
          attackers: inCheckNow ? this.getAttackingSquares(checkSquare, -this.turn) : []
        };
      }

      if (this.halfMoveClock >= 100) {
        return {
          over: true,
          reason: 'fifty_move',
          winner: 0,
          inCheck: inCheckNow,
          checkSquare,
          attackers: inCheckNow ? this.getAttackingSquares(checkSquare, -this.turn) : []
        };
      }

      if (this.isInsufficientMaterial()) {
        return {
          over: true,
          reason: 'insufficient_material',
          winner: 0,
          inCheck: inCheckNow,
          checkSquare,
          attackers: inCheckNow ? this.getAttackingSquares(checkSquare, -this.turn) : []
        };
      }

      return {
        over: false,
        reason: null,
        winner: 0,
        inCheck: inCheckNow,
        checkSquare,
        attackers: inCheckNow ? this.getAttackingSquares(checkSquare, -this.turn) : []
      };
    }

    getCapturedAndMaterial() {
      const startCounts = {
        [PIECE.P]: 8, [PIECE.N]: 2, [PIECE.B]: 2, [PIECE.R]: 2, [PIECE.Q]: 1
      };
      const curW = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
      const curB = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
      let matW = 0;
      let matB = 0;

      for (let sq = 0; sq < 64; sq++) {
        const p = this.board[sq];
        if (!p) continue;
        const t = Math.abs(p);
        if (t === PIECE.K) continue;
        if (p > 0) {
          curW[t]++;
          matW += MATERIAL_DISPLAY[t];
        } else {
          curB[t]++;
          matB += MATERIAL_DISPLAY[t];
        }
      }

      const capturedByWhite = []; // black pieces missing
      const capturedByBlack = []; // white pieces missing
      for (const t of [PIECE.Q, PIECE.R, PIECE.B, PIECE.N, PIECE.P]) {
        const missingB = Math.max(0, startCounts[t] - curB[t]);
        for (let i = 0; i < missingB; i++) capturedByWhite.push(-t);
        const missingW = Math.max(0, startCounts[t] - curW[t]);
        for (let i = 0; i < missingW; i++) capturedByBlack.push(t);
      }

      return {
        capturedByWhite,
        capturedByBlack,
        advantage: matW - matB // >0 white leads, <0 black leads
      };
    }

    toPGN(meta = {}) {
      const lines = [
        `[Event "${meta.event || 'Aether Chess Arena'}"]`,
        `[Date "${new Date().toISOString().slice(0, 10)}"]`,
        `[White "${meta.white || 'White'}"]`,
        `[Black "${meta.black || 'Black'}"]`,
        `[Result "${meta.result || '*'}"]`,
        ''
      ];
      let movetext = '';
      for (let i = 0; i < this.sanHistory.length; i++) {
        if (i % 2 === 0) movetext += `${(i >> 1) + 1}. `;
        movetext += this.sanHistory[i] + ' ';
      }
      movetext += meta.result || '*';
      lines.push(movetext.trim());
      return lines.join('\n');
    }
  }

  global.ChessCore = {
    PIECE,
    WHITE,
    BLACK,
    CASTLE,
    FLAG,
    PIECE_CHARS,
    PIECE_VALUES,
    sqToAlg,
    algToSq,
    pieceCode,
    ChessEngine
  };
})(window);
