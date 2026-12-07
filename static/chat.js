const questions= [
    {id:"diet", prompt: "What are your dietary preferences?", options: ["Non-Vegetarian", "Vegetarian", "Vegan", "Pescatarian", "Keto", "Paleo", "Other (Please specify):"]},
    {id:"alergies", prompt: "Please select any allergies: ", options: ["Peanuts", "Milk", "Egg", "Nuts (excluding peanuts)", "Wheat", "Soy", "Fish", "Shellfish", "Sesame", "Other (please specify):"], multiple: true},
    {id: "num-meals", prompt: "How many meals do you consume per day?", options: ["2", "3", "4"]},
    {id: "time", prompt: "How much time do you have per meal?", options: ["15", "30", "45", "60", "60+"]},
    {id: "level", prompt:"What is your cooking skill level?", options: ["newbie", "ok", "decent", "chef"]},
    {id: "budget", prompt: "What is your grocery budget?", options: ["Low", "Medium", "High"]},
    {id: "flavor", prompt: "What type of cusine would you prefer", options: ["Italian", "Mexican", "Chinese", "Japanese", "Indian", "Mediterranean", "American", "Doesn't Matter"]},
    {id: "goal", prompt: "What are you looking for in a meal?", options: ["Filling", "More plant-based", "Easy prep", "Healthy", "Other"], multiple: true}
];


const form= document.querySelector("#diet-form");
const questionText= document.querySelector("#question-text");
const choices= document.querySelector("#choices");
const progress= document.querySelector("#progress");
const chatHistory= document.querySelector("#chat-history");
const backButton= document.querySelector("#back-button");
const nextButton= document.querySelector("#next-button");
const restartButton= document.querySelector("#restart-button");
const message= document.querySelector("#message");
const mealPlanSection= document.querySelector("#meal-plan");
const mealCards= document.querySelector("#meal-cards");
const retryButton = document.querySelector("#retry-button");
const otherDetails = document.querySelector("#other-details");
const otherInput = document.querySelector("#other-input");

let currentStep=0;
let answers= {};

function updateOtherField() {
    const selected = choices.querySelectorAll('input[name="answer"]:checked');

    const hasOther = Array.from(selected).some(function (input) {
        return input.value.toLowerCase().startsWith("other");
    });

    otherDetails.hidden = !hasOther;
    otherInput.disabled = !hasOther;
    otherInput.required = hasOther;
}

function showQuestion(){
    const question= questions[currentStep];
    const savedAnswer= answers[question.id];

    progress.textContent= "Question "+ (currentStep +1) + " of "+ questions.length;
    backButton.hidden= currentStep ===0;
    nextButton.textContent= currentStep ===questions.length-1? "Generate my meal plan":"Continue";

    showHistory();
    questionText.textContent= question.prompt;
    choices.replaceChildren();

    for(const option of question.options){
        const label=document.createElement("label");
        const input= document.createElement("input");

        input.type= question.multiple? "checkbox": "radio";
        input.name= "answer";
        input.value= option;
        input.required= !question.multiple;
        if (question.multiple) {
            input.checked = Array.isArray(savedAnswer) && savedAnswer.includes(option);
        } else {
            input.checked = savedAnswer === option;
        } 
        

        const text= question.id === "time" ? option + " minutes": option;
        label.append(input, " "+ text);
        choices.append(label);
    }

    otherInput.value = answers.other_details?.[question.id] || "";
    updateOtherField();
}

function showHistory(){
    chatHistory.replaceChildren();

    for(const question of questions.slice(0, currentStep)){
        const answer= answers[question.id];
        const questionBubble= document.createElement("p");
        const answerBubble= document.createElement("p");

        questionBubble.className= "question-bubble";
        questionBubble.textContent= question.prompt;

        answerBubble.className= "answer-bubble";

        if (Array.isArray(answer)){
            answerBubble.textContent= answer.length ? answer.join(", "): "Skipped";
        }
        else if (question.id === "time") {
            answerBubble.textContent = answer + " minutes";
        }
        else{
            answerBubble.textContent= answer;
        }

        chatHistory.append(questionBubble, answerBubble);
    }
}

retryButton.addEventListener("click", requestMealPlan);

choices.addEventListener("change", updateOtherField);

function saveCurrentAnswer(){
    const question= questions[currentStep];
    const selected= new FormData(form).getAll("answer");

    if(question.multiple){
        answers[question.id]= selected;
    }
    else{
        answers[question.id]= selected[0];
    }

    if (!otherInput.disabled) {
    if (!answers.other_details) {
        answers.other_details = {};
    }
    answers.other_details[question.id] = otherInput.value.trim();
    } 
    else if (answers.other_details) {
        delete answers.other_details[question.id];
}
}

function addText(parent, tag, text){
    const element= document.createElement(tag);
    element.textContent= text;
    parent.append(element);
}

function renderPlan(plan){
    mealCards.replaceChildren();
    for (const mealType of ["breakfast", "lunch", "dinner"]){
        const meal= plan[mealType];
        const card= document.createElement("article");
        card.className= "meal-card";

        addText(card, "p", mealType);
        addText(card, "h3", meal.name);
        addText(card, "p", meal.minutes + " minutes");

        addText(card, "h4", "Ingredients");
        const ingredientList = document.createElement("ul");
        for (const ingredient of meal.ingredients){
            addText(ingredientList, "li", ingredient);
        }
        card.append(ingredientList);

        addText(card, "h4", "Directions");
        const directions= document.createElement("ol");
        for (const step of meal.steps){
            addText(directions, "li", step);
        }
        card.append(directions);

        mealCards.append(card);
    }
    mealPlanSection.hidden= false;
}

async function requestMealPlan(){
    message.textContent = "Generating your meal plan. This may take a minute...";
    retryButton.hidden = true;
    restartButton.disabled=true;

    try{
        const response = await fetch("/api/plan", {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify(answers)});

        const data= await response.json();
        if(!response.ok){
            throw new Error(data.error || "Flask returned stats "+response.status);
        }
        renderPlan(data);
        message.textContent= "";
    }
    catch(error){
        console.error("Meal plan request failed: ", error);
        message.textContent= error.message;
        retryButton.hidden = false;
    }
    finally{
        restartButton.disabled= false;
    }
}

form.addEventListener("submit", function(event){
    event.preventDefault();
    saveCurrentAnswer();
    currentStep +=1;

    if(currentStep<questions.length){
    showQuestion();
    }
    else{
        showHistory();
        form.hidden=true;
        progress.textContent= "Questionnaire complete";
       requestMealPlan();
    }
});

backButton.addEventListener("click", function(){
    saveCurrentAnswer();
    currentStep -= 1;
    showQuestion();
});

restartButton.addEventListener("click", function(){
    answers= {};
    currentStep=0;
    form.hidden= false;
    message.textContent= "";
    mealPlanSection.hidden= true;
    showQuestion();
});

showQuestion();
