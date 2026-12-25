-- The 3D playhouse card in lesson 2 of the demo Shakespeare course gets a name instead of a command, and its text
-- loses the operating instructions, which the card's own controls now carry.
-- Before: title "Now walk in"; prompt "A playhouse like the Globe, rebuilt from drawings, contracts and digs. Turn it,
-- stand in the yard, climb to the galleries. Find the place you would hide, and the place you would want to be seen."
-- Changes nothing in a database without that card.
UPDATE public.lessons
SET payload = regexp_replace(
  replace(payload::text, ' Turn it, stand in the yard, climb to the galleries.', ''),
  '"title":\s*"Now walk in"', '"title": "The playhouse"')::jsonb
WHERE course_id = '5776c3c6-bd86-458d-bcf1-9dfd33573ac2' AND lesson_number = 2 AND payload::text ~ '"title":\s*"Now walk in"';
