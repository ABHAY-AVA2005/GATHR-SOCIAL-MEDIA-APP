// Sends gathering details to Gemini only when the member submits the planner form.
// Reusing a plan pre-fills the post composer; it never creates or publishes a post automatically.
import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import NavBar from "../../components/navBar/navBar";
import geminiRequest from "../../utils/geminiRequest";
import "./gatheringPlannerPage.css";

export default function GatheringPlannerPage() {
    const token = useSelector((state) => state.token);
    const navigate = useNavigate();
    const [details, setDetails] = useState({
        occasion: "",
        location: "",
        date: "",
        groupSize: "",
    });
    const [plan, setPlan] = useState(null);
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    const generatePlan = async (event) => {
        event.preventDefault();
        setLoading(true);
        setError("");
        try {
            setPlan(await geminiRequest(token, "planner", details));
        } catch (requestError) {
            setError(requestError.response?.data?.message || "Unable to create a gathering plan.");
        } finally {
            setLoading(false);
        }
    };

    const useInPost = () => {
        // Keep the generated caption within the existing post limit before opening the composer.
        // Carry over the chosen place as form state; this action does not publish anything.
        const caption = `${plan.title}\n${plan.plan.map((item) => `• ${item}`).join("\n")}`.slice(0, 500);
        navigate("/newpost", {
            state: {
                caption,
                location: details.location,
            },
        });
    };

    return (
        <div className="gatheringPlannerPage">
            <NavBar/>
            <main className="gatheringPlannerContent">
                <h1>Plan a gathering</h1>
                <p>Turn an idea into a practical plan, checklist, and poll options you can adapt for your people.</p>
                <form onSubmit={generatePlan}>
                    <label>
                        What are you planning?
                        <textarea
                            required
                            maxLength={500}
                            value={details.occasion}
                            onChange={(event) => setDetails((current) => ({ ...current, occasion: event.target.value }))}
                            placeholder="A relaxed picnic with friends"
                        />
                    </label>
                    <label>
                        Place or area (optional)
                        <input
                            maxLength={100}
                            value={details.location}
                            onChange={(event) => setDetails((current) => ({ ...current, location: event.target.value }))}
                            placeholder="Neighborhood or city"
                        />
                    </label>
                    <label>
                        Date or timing (optional)
                        <input
                            maxLength={100}
                            value={details.date}
                            onChange={(event) => setDetails((current) => ({ ...current, date: event.target.value }))}
                            placeholder="Saturday afternoon"
                        />
                    </label>
                    <label>
                        Group size (optional)
                        <input
                            maxLength={50}
                            value={details.groupSize}
                            onChange={(event) => setDetails((current) => ({ ...current, groupSize: event.target.value }))}
                            placeholder="About 6 people"
                        />
                    </label>
                    <p className="plannerPrivacyNote">These details are sent to Gemini only when you generate a plan. GATHR does not save them.</p>
                    {error && <p role="alert">{error}</p>}
                    <button type="submit" disabled={loading}>{loading ? "Planning..." : "Create plan"}</button>
                </form>

                {plan && (
                    <section className="generatedGatheringPlan" aria-live="polite">
                        <h2>{plan.title}</h2>
                        <h3>Suggested plan</h3>
                        <ol>{plan.plan.map((item, index) => <li key={`${index}-${item}`}>{item}</li>)}</ol>
                        <h3>Checklist</h3>
                        <ul>{plan.checklist.map((item, index) => <li key={`${index}-${item}`}>{item}</li>)}</ul>
                        <h3>Poll options</h3>
                        <ul>{plan.pollOptions.map((item, index) => <li key={`${index}-${item}`}>{item}</li>)}</ul>
                        <p className="plannerDisclaimer">AI suggestions can be inaccurate. Confirm details with your group before making plans.</p>
                        <button type="button" onClick={useInPost}>Use plan in a post</button>
                    </section>
                )}
            </main>
        </div>
    );
}
