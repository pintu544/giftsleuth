# GiftSleuth build decisions

The build brief and supplied spec settle the implementation scope.

| Question | Decision |
| --- | --- |
| What proves the core flow? | A 360 px phone view and a desktop view produce three usable gift picks, with a gift card that opens from a copied link. |
| What does the shopper enter? | Relationship, likes, optional dislikes, budget, and INR or USD. Christmas is fixed. |
| Where does code run? | The page exports from Next.js. Generation, tracking, and private stats use Netlify Functions. |
| When does generation fall back? | Missing API key, provider failure, or invalid output after one retry within the overall deadline. |
| What can a pick claim? | Its fit and estimated price. Product links search the appropriate Amazon storefront. |
| What do shared cards contain? | The three picks and currency in bounded base64url JSON. The reader can start their own list. |
| What is stored? | One Netlify Blobs key per session, generation, or share. Test events are skipped. |
| How is the build verified? | Node tests, static export, direct handler smoke, and rendered browser checks on mobile and desktop. |
| Who handles the launch? | The orchestrator handles deploy, repository, and environment setup. |
