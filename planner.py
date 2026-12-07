import json
from groq import Groq

MODEL = "openai/gpt-oss-20b"


def ask_groq(prompt):
    client = Groq(timeout=45.0, max_retries=0)
    result = client.chat.completions.create(
        model=MODEL,
        messages=[{"role": "user", "content": prompt}],
        response_format={"type": "json_object"},
        max_completion_tokens=2000
    )
    return result.choices[0].message.content

RECIPE_SCHEMA = {
    "type": "object",
    "additionalProperties": False,
    "properties": {
        "name": {"type": "string"},
        "minutes": {"type": "integer"},
        "ingredients": {"type": "array", "items": {"type": "string"}},
        "steps": {"type": "array", "items": {"type": "string"}}
    },
    "required": ["name", "minutes", "ingredients", "steps"]
}

PLAN_SCHEMA = {
    "type": "object",
    "additionalProperties": False,
    "properties": {
        "breakfast": RECIPE_SCHEMA,
        "lunch": RECIPE_SCHEMA,
        "dinner": RECIPE_SCHEMA
    },
    "required": ["breakfast", "lunch", "dinner"]
}

def generate_plan(answers):
    excluded = answers["alergies"]
    prompt = f"""
Create a hearty meal plan for one person. Return one recipe each for
breakfast, lunch, and dinner. The meals-per-day answer is background
information. Always return these three meal slots.

Use the person's diet and avoid all allergens listed in their answers.
Match their cooking skill, budget, cuisine preference, and meal goals.
For a numeric time choice, keep each recipe within that many minutes.
If the choice is 60+, longer recipes are acceptable.

Give quantities for every ingredient and short, practical cooking steps.
Return JSON matching the schema.

Choose ingredients freely within the selected diet.
Exclude these foods and ingredients made from them: {json.dumps(excluded)}

Questionnaire answers:
{json.dumps(answers, indent=2)}

Response schema:
{json.dumps(PLAN_SCHEMA)}

Use the notes in other_details as extra preferences for their matching questions.
Treat an allergy note as an ingredient exclusion. Keep the required three-meal JSON format.
"""

    reply = ask_groq(prompt)
    return json.loads(reply)

if __name__ == "__main__":
    test_answers = {
        "diet": "Vegan",
        "alergies": ["Peanuts"],
        "num-meals": "3",
        "time": "15",
        "level": "newbie",
        "budget": "Low",
        "flavor": "Mediterranean",
        "goal": ["Filling", "Easy prep"]
    }

    print("Generating a meal plan...")
    plan = generate_plan(test_answers)

    print(json.dumps(plan, indent=2))
    print("Breakfast name:", plan["breakfast"]["name"])