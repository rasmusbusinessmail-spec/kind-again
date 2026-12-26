# Kind Again

**Write to the people who helped before. Know who first, what to say, and whether it worked.**

- **Try it:** https://rasmusbusinessmail-spec.github.io/kind-again/
- **Video (2:36):** https://youtu.be/n1KzlOJBd0w
- **Notebook:** https://www.kaggle.com/code/rasmushovgaard/kind-again-who-to-write-to-first
- **Code:** https://github.com/rasmusbusinessmail-spec/kind-again

## The problem

When a shelter needs money for an operation, it posts an appeal and hopes strangers see it. Meanwhile the names of people who have already given sit in a spreadsheet. Writing to all of them takes days, so often nobody does.

Kind Again turns that spreadsheet into an evening's work. It answers four questions: who to write to, what to say first, whether to use a sponsor's match, and whether the messages worked.

## Try it in two minutes

1. Press **Try it with an invented shelter**. It loads 240 invented donors.
2. Move the slider to the number of messages you have time for.
3. In step 2, type your own opening line. The order changes as you type, and the app shows which words did it.
4. In step 3, open a message and its gift page. The payment is simulated.
5. In step 4, write down a gift.

Then use your own file: a CSV with Name, Phone, Date and Amount. English and Malay headings, Malaysian dates and phone numbers, and exports with semicolons all work. Rows the app cannot read are listed with the reason.

## Who pays, and how the money moves

The payers are past supporters, who already trust the shelter, and a sponsor who doubles their gifts up to a fixed limit. A supporter opens the link in WhatsApp, chooses an amount and pays on the shelter's own payment page. The money goes from the bank to the payment provider to the shelter. It never passes through us.

**Simulated:** the payment, the sponsor and the example shelter. **Real:** the models, the list reader, the messages, the WhatsApp links and the results.

On PetFinder.my, the gift page could be the animal's existing listing, and a shelter's donor history could fill the list by itself.

## The data science

Every model here learned from what real people did. We did not simulate a donor, a gift or a click.

**Who to write to.** The data is a letter sent to 50,082 past donors of a US non-profit (Karlan & List 2007); 1,034 gave again. A logistic regression on three facts (number of gifts, months since the last, years since the first) gives the chance of a gift. Multiplied by the expected size, that gives the order. We used five rounds of 5-fold cross-validation.

| First half of the list | Money found | Givers found |
|---|---:|---:|
| **Kind Again** | **85%** | **77%** |
| Recency, frequency and amount score | 82% | 73% |
| Largest gift first | 74% | 49% |
| Most recent first | 72% | 74% |
| Random | 49% | 50% |

A shelter that writes to half its list keeps about 85% of the money (95% interval 82% to 87%) and leaves the other half in peace.

*Where a simple rule wins:* for the first 20% of messages, largest gift first finds slightly more money (62% against 57%). Our order finds 43% more people who give.

*A model we rejected:* boosted trees that also saw the exact largest gift reached an AUC of 0.77 against our 0.71. Part of the gain came from an unexplained spike: people whose largest gift was exactly $100 gave almost five times as often as those at $50. We do not expect that spike in a Malaysian list, so we kept the simpler model.

*Does it travel?* We applied the US model, unchanged, to 748 blood donors in Taiwan. Its AUC was 0.752 (0.71 to 0.80). A model trained on those donors scored 0.751.

**What to say first.** Upworthy showed different headlines for the same story to visitors picked at random. We dropped tests with uneven groups and trained a ridge regression on words and word pairs. On 2,231 comparisons from the archive's own holdout file:

- the line we pick gets 11% more clicks than the average line (10% to 12%); a perfect choice would get 31%. Upworthy reused headlines: in the 858 comparisons with none seen in training, the gain is 9.7% against 11.3% overall;
- when one of two lines clearly won, we name the winner 74% of the time;
- in 79 comparisons about animals, the gain was 10% (3% to 17%).

Words such as "help", "save" and "money" went with fewer clicks. During development we looked at the holdout for four nearby settings, so it is not completely untouched. The final settings were chosen without it.

**What a match is worth.** Chance decided who was offered a match in the donor letter, so this effect is causal. People offered one gave 23% more often (9% to 41%). Money per letter rose 19%, but that interval touches zero, so the app does not promise it. Matching 2:1 or 3:1 showed no clear extra effect over 1:1 and uses up a sponsor's money faster. The app only offers 1:1.

## Did it work? The app can tell

People who are likely to give might have given anyway. No ranking can rule that out. So the app can keep back one chosen person in ten, at random. It then compares the two groups and says "too few people to tell" until the difference is clear.

## Safeguards

- The donor list is read and stored only in the browser. The page's security policy blocks it from contacting other servers.
- People who opted out are never ranked. Every message says how to stop, and one button removes a person for good, also when a new list is loaded.
- A volunteer sends each message by hand from the shelter's own number. Nothing can send in bulk.
- Gift links carry no name or phone number. They do carry the suggested amount, which is the person's largest past gift, so a forwarded link shows it. In real use, PetFinder.my would verify the shelter before a page could take money, because anyone can make a link.
- When a line is not everyday English, the app says it cannot rank it.

## Cost per 1,000 active users

The app is a static site. All models are plain numbers in one file (45 KB compressed), so inference runs on the visitor's device.

| Monthly, 1,000 donors written to | |
|---|---:|
| Hosting (free static hosting) | RM 0 |
| Inference and messages | RM 0 |
| Gifts at the 2.1% response in our data × RM 50 (assumed) | RM 1,050 |
| Payment fees, 21 × RM 1.25 per FPX payment | − RM 26 |
| **To the shelter** | **about RM 1,020** |

The 2.1% comes from US letters. The response to WhatsApp messages in Malaysia is not known. The real cost is a volunteer's time, which is why the order matters: with half the messages, the same table keeps about 85% of the gifts.

## Limits

- None of our data comes from pet donors or from Malaysia. The app therefore shows an order and never predicts an amount raised.
- A click is not a gift, and the line model learned from US readers in 2013 to 2015. It knows English only.
- Results live in one browser, so two volunteers cannot share a list yet.

## Sources

Karlan & List 2007 (doi:10.7910/DVN/27853). Upworthy Research Archive, Matias et al. 2021 (doi:10.1038/s41597-021-00934-7). Blood Transfusion Service Center, Yeh 2008 (doi:10.24432/C5GS39). FPX fee: Billplz Basic, as listed by HitPay on 5 December 2026. No PetFinder.my data was used and its site was never contacted. The code, text and pictures were made with AI tools.
