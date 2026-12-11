# Bedtijd

Generates personalised Dutch bedtime stories for one household's children, which a parent reads aloud.

## Language

**Child**:
A persisted profile of one of the household's kids (name, birth date, likes, things to avoid) for whom **Stories** are tailored. A **Child** is the story's audience, not by default its protagonist.
_Avoid_: Kid, user, profile, listener

**Parent**:
The adult who requests and reads aloud a **Story**. The only person who uses the app.
_Avoid_: User, reader, admin

**Story**:
A single generated bedtime tale, kept in the library after generation and written for one or more **Children**.
_Avoid_: Tale, generation, output

**Story Request**:
What the **Parent** asks for: which **Children**, a length, and an optional free-text wish.
_Avoid_: Prompt, query, order

**Reading Age**:
The age a **Story** is written for: the **Children**'s ages averaged with a skew toward the youngest, plus one year. The **Parent** can override it per **Story Request**.
_Avoid_: Target age, level

**Illustration**:
An image shown inline at a scene break the **Story** itself marks. A **Story** has a few at most.
_Avoid_: Picture, image, cover

**Cast**:
The characters of one **Story**, each with a fixed visual description so that every **Illustration** draws them the same way.
_Avoid_: Visual bible, character sheet

**Favourite**:
A **Story** the **Parent** has marked for re-reading.
_Avoid_: Bookmark, like
