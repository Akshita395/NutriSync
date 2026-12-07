from urllib.error import HTTPError, URLError

from planner import generate_plan

from flask import Flask, render_template, jsonify, request

from groq import BadRequestError

app= Flask(__name__)
@app.get("/")
def home():
    return render_template("index.html")

SINGLE_CHOICES = {
    "diet": ["Non-Vegetarian", "Vegetarian", "Vegan", "Pescatarian",
             "Keto", "Paleo", "Other (Please specify):"],
    "num-meals": ["2", "3", "4"],
    "time": ["15", "30", "45", "60", "60+"],
    "level": ["newbie", "ok", "decent", "chef"],
    "budget": ["Low", "Medium", "High"],
    "flavor": ["Italian", "Mexican", "Chinese", "Japanese", "Indian",
               "Mediterranean", "American", "Doesn't Matter"],
}

MULTIPLE_CHOICES = {
    "alergies": ["Peanuts", "Milk", "Egg", "Nuts (excluding peanuts)",
                 "Wheat", "Soy", "Fish", "Shellfish", "Sesame",
                 "Other (please specify):"],
    "goal": ["Filling", "More plant-based", "Easy prep", "Healthy", "Other"],
}

def validate_answers(answers):
    if not isinstance(answers, dict):
        return "Please submit the questionaire."

    for field, choices in SINGLE_CHOICES.items():
        answer= answers.get(field)
        if answer not in choices:
            return f"Choose a valid answer for {field}."

    for field, choices in MULTIPLE_CHOICES.items():
        selected= answers.get(field)
        label= "allergies" if field== "alergies" else field

        if not isinstance(selected, list):
            return f"Submit {label} as a list of choices."

        for answer in selected:
            if answer not in choices:
                return f"Choose a valid option for {label}."

    return None
            
            
def valid_plan(plan):
    if not isinstance(plan, dict):
        return False

    for meal_type in ["breakfast", "lunch", "dinner"]:
        meal = plan.get(meal_type)

        if not isinstance(meal, dict):
            return False

        if not isinstance(meal.get("name"), str) or not meal["name"].strip():
            return False

        if type(meal.get("minutes")) is not int or meal["minutes"] <= 0:
            return False

        for field in ["ingredients", "steps"]:
            items = meal.get(field)
            if not isinstance(items, list) or not items:
                return False
            if any(not isinstance(item, str) or not item.strip() for item in items):
                return False

    return True

@app.post("/api/plan")
def create_plan():
    answers = request.get_json(silent=True)
    error = validate_answers(answers)

    if error is not None:
        return jsonify({"error": error}), 400

    try:
        plan = generate_plan(answers)
    except BadRequestError as error:
        app.logger.warning("Groq rejected the meal-plan request: %s", error)
        return jsonify({"error": "The model couldn’t generate a valid meal plan. Try again."}), 502
    except TimeoutError:
        return jsonify({"error": "GROQ took too long. Please try again."}), 504
    except HTTPError as error:
        print("Groq error:", error.code, error.read().decode("utf-8", errors="replace"))
        return jsonify({"error": f"Groq returned HTTP {error.code}."}), 502
    except URLError:
        return jsonify({
            "error": "Couldn't get a reply from GROQ. Check that it is running "
                     "and that the model in planner.py appears in GROQ list."
        }), 502
    except (ValueError, KeyError, TypeError):
        return jsonify({"error": "Ollama returned an unreadable plan. Please try again."}), 502

    if not valid_plan(plan):
        return jsonify({"error": "Ollama returned an incomplete plan. Please try again."}), 502

    return jsonify(plan)

