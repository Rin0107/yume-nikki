---- MODULE Access ----
\* 誰のデータに届くか (src/worker/db.ts・session.ts) の仕様。
\* - 夢を読む・消す・公開を切り替えるのは、生きているセッションの持ち主だけ (db.ts は全部 WHERE user_id = ? で絞る)
\* - 公開にした夢は、生きているセッションの誰でも読める (db.ts の listPublic。持ち主の許可 2026-11-26)
\* - セッションは期限 (expires_at) の前だけ生きている (session.ts・db.ts の findLogin)
\* Access.cfg の INVARIANT ごとに、実装を検査するテスト "Spec_<名前>: …" がある (tests/unit/db.test.ts・worker.test.ts)。
EXTENDS Naturals

CONSTANTS Users, Items, MaxTime, None

VARIABLES owner, public, sessions, now, reads, last

vars == <<owner, public, sessions, now, reads, last>>

Init == /\ owner = [i \in Items |-> None]
        /\ public = [i \in Items |-> FALSE]
        /\ sessions = {}
        /\ now = 0
        /\ reads = {}
        /\ last = None

\* u のセッションが今 生きている (期限の前)
Live(u) == \E s \in sessions : s[1] = u /\ now < s[2]

Tick == /\ now < MaxTime
        /\ now' = now + 1
        /\ UNCHANGED <<owner, public, sessions, reads, last>>

Login(u) == /\ now + 1 <= MaxTime
            /\ sessions' = sessions \cup {<<u, now + 1>>}
            /\ UNCHANGED <<owner, public, now, reads, last>>

Add(u, i) == /\ Live(u)
             /\ owner[i] = None
             /\ owner' = [owner EXCEPT ![i] = u]
             /\ last' = <<u, i, now>>
             /\ UNCHANGED <<public, sessions, now, reads>>

\* 持ち主は自分のものを読める
Read(u, i) == /\ Live(u)
              /\ owner[i] = u
              /\ reads' = reads \cup {<<u, i>>}
              /\ last' = <<u, i, now>>
              /\ UNCHANGED <<owner, public, sessions, now>>

\* 公開の切り替えは持ち主だけ。公開をやめたら、読んだ記録からその夢を消す
Publish(u, i) == /\ Live(u)
                 /\ owner[i] = u
                 /\ \E b \in BOOLEAN :
                       /\ public' = [public EXCEPT ![i] = b]
                       /\ reads' = IF b THEN reads ELSE {r \in reads : r[2] # i}
                 /\ last' = <<u, i, now>>
                 /\ UNCHANGED <<owner, sessions, now>>

\* 公開の夢は、生きているセッションの誰でも読める
ReadPublic(u, i) == /\ Live(u)
                    /\ public[i]
                    /\ reads' = reads \cup {<<u, i>>}
                    /\ last' = <<u, i, now>>
                    /\ UNCHANGED <<owner, public, sessions, now>>

Delete(u, i) == /\ Live(u)
                /\ owner[i] = u
                /\ owner' = [owner EXCEPT ![i] = None]
                /\ public' = [public EXCEPT ![i] = FALSE]
                /\ reads' = {r \in reads : r[2] # i}
                /\ last' = <<u, i, now>>
                /\ UNCHANGED <<sessions, now>>

\* 時間の終わり (行き詰まりではない)
Done == /\ now = MaxTime
        /\ UNCHANGED vars

Next == \/ Tick
        \/ Done
        \/ \E u \in Users : Login(u)
        \/ \E u \in Users, i \in Items :
              Add(u, i) \/ Read(u, i) \/ Publish(u, i) \/ ReadPublic(u, i) \/ Delete(u, i)

Spec == Init /\ [][Next]_vars

\* 読んだものは、読んだ人のものか、公開の夢
PrivateOwnerOnly == \A r \in reads : owner[r[2]] = r[1] \/ public[r[2]]

\* 最後に触れたのは、その時に生きていたセッションから
NoExpiredAccess == last = None \/ \E s \in sessions : s[1] = last[1] /\ last[3] < s[2]
====
