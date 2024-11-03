# Fourteen Questions

This is a social experiment to see if we can create a new way for people to connect with people.

## Concept workflow

A user creates an account using external auth.  Their first task is to fill out a profile with personal information and 7 questions they would ask a stranger to get to know them.  The only information that initially gets shared is their first question.

The user then gets moved to the discovery feature where the first question of random strangers are presented to them.  The user can choose to answer the question, save it to answer it later, or hide it so they never see it again.

If they choose to answer it, it sents the second user their response along with the original user's first question.  This pattern continues with each question creating a thread that encourages a conversation around that question.

After all 14 questions have been answered both users are asked if they want to connect with each other and given different types of connections ranging from penpals, platonic, to romantic.  Both users can select as many possibilities as they want and, if there is any overlap, they will both be informed how they overlap.  Then they will have access to each other's profiles.

## Guiding theories

There are people seeking connections that are not professional and not romantic.  This population is not really being served by current applications.

There is a gap, of creating new genuine connections outside one's social circle, that is not being filled by social media or dating apps.

By having publicly facing profile and picture, a user starts from a place of vulnerability resulting in being defensive.

Privacy will encourage users to be themselves and open up.

People will be more likely to connect with people they wouldn't typically connect with if they get to know them before seeing their biographical information.

Making disconnecting as easy as connecting will limit ghosting.

By handling disconnecting for users and making it immediate, we can avoid the abusive backlash that often happens.


#Technologies used

- [Next.js](https://nextjs.org)
- [Drizzle](https://orm.drizzle.team)
- [Tailwind CSS](https://tailwindcss.com)
- [tRPC](https://trpc.io)
- [Zod](https://zod.dev)
- [React Hook Form](https://react-hook-form.com)
- [Clerk](https://clerk.com)

## Deployments

For depolyments are happening through [Vercel](https://create.t3.gg/en/deployment/vercel)
