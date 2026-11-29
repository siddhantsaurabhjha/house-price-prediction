
const API_URL = "http://127.0.0.1:8000";


// ========================================
// COMMON FUNCTIONS
// ========================================

function formatPrice(price) {
    return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 0
    }).format(price);
}


// ========================================
// SINGLE HOUSE PREDICTION
// ========================================

const predictionForm = document.getElementById("predictionForm");
const predictionResult = document.getElementById("predictionResult");

function displayResult(data) {

    predictionResult.innerHTML = `
        <div class="feature-box">
            <h2>Prediction Result</h2>

            <p id="propertyLocation"></p>

            <h3>Estimated Current Price</h3>
            <h2 id="currentPrice"></h2>

            <div class="form-grid">
                <div>
                    <h3>6 Months Forecast</h3>
                    <h2 id="price6m"></h2>
                    <p id="growth6m"></p>
                </div>

                <div>
                    <h3>12 Months Forecast</h3>
                    <h2 id="price12m"></h2>
                    <p id="growth12m"></p>
                </div>
            </div>

            <hr>

            <h3>Market Trend</h3>
            <p id="marketTrend"></p>
        </div>
    `;

    document.getElementById("propertyLocation").textContent =
        `${data.city}, ${data.locality}`;

    document.getElementById("currentPrice").textContent =
        formatPrice(data.current_price_inr);

    document.getElementById("price6m").textContent =
        formatPrice(data.predicted_price_6m_inr);

    document.getElementById("price12m").textContent =
        formatPrice(data.predicted_price_12m_inr);

    document.getElementById("growth6m").textContent =
        `${data.growth_6m_percent}% Growth`;

    document.getElementById("growth12m").textContent =
        `${data.growth_12m_percent}% Growth`;

    document.getElementById("marketTrend").textContent =
        data.trend_12m;
}


if (predictionForm) {

    predictionForm.addEventListener("submit", async function (event) {

        event.preventDefault();

        const submitButton = predictionForm.querySelector(
            'button[type="submit"]'
        );

        const houseData = {

            city: document.getElementById("city").value.trim(),

            locality: document.getElementById("locality").value.trim(),

            property_type: document.getElementById("property_type").value,

            bhk: Number(document.getElementById("bhk").value),

            area_sqft: Number(document.getElementById("area_sqft").value),

            bathrooms: Number(document.getElementById("bathrooms").value),

            floor: Number(document.getElementById("floor").value),

            total_floors: Number(document.getElementById("total_floors").value),

            property_age_years: Number(
                document.getElementById("property_age_years").value
            ),

            furnishing: document.getElementById("furnishing").value,

            parking_spaces: Number(
                document.getElementById("parking_spaces").value
            ),

            has_lift: Number(document.getElementById("has_lift").value),

            gated_community: Number(
                document.getElementById("gated_community").value
            ),

            metro_distance_km: Number(
                document.getElementById("metro_distance_km").value
            ),

            hospital_distance_km: Number(
                document.getElementById("hospital_distance_km").value
            ),

            school_distance_km: Number(
                document.getElementById("school_distance_km").value
            ),

            amenity_score: Number(
                document.getElementById("amenity_score").value
            )
        };

        submitButton.disabled = true;
        submitButton.textContent = "Predicting...";

        predictionResult.textContent =
            "Please wait, predicting house price...";

        try {

            const response = await fetch(
                `${API_URL}/predict-trend`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify(houseData)
                }
            );

            const data = await response.json();

            if (!response.ok) {

                let errorMessage = data.detail;

                if (Array.isArray(errorMessage)) {
                    errorMessage = errorMessage
                        .map(error => error.msg)
                        .join(", ");
                }

                if (typeof errorMessage !== "string") {
                    errorMessage = JSON.stringify(errorMessage);
                }

                throw new Error(errorMessage || "Prediction failed.");
            }

            displayResult(data);

        } catch (error) {

            predictionResult.textContent =
                "Error: " + error.message;

            console.error("Prediction Error:", error);

        } finally {

            submitButton.disabled = false;
            submitButton.textContent = "Predict House Price";

        }

    });

}


// ========================================
// BULK CSV PREDICTION
// ========================================

const bulkForm = document.getElementById("bulkPredictionForm");
const csvFileInput = document.getElementById("csvFile");
const selectedFile = document.getElementById("selectedFile");
const bulkResult = document.getElementById("bulkResult");
const bulkSubmitButton = document.getElementById("bulkSubmitButton");


// Display selected file information

if (csvFileInput) {

    csvFileInput.addEventListener("change", function () {

        const file = csvFileInput.files[0];

        bulkResult.innerHTML = "";

        if (!file) {
            selectedFile.textContent = "No file selected";
            return;
        }

        if (!file.name.toLowerCase().endsWith(".csv")) {

            selectedFile.textContent = "Invalid file format";

            bulkResult.innerHTML = `
                <div class="bulk-error">
                    Please select a CSV file.
                </div>
            `;

            csvFileInput.value = "";
            return;
        }

        if (file.size > 10 * 1024 * 1024) {

            selectedFile.textContent = "File is too large";

            bulkResult.innerHTML = `
                <div class="bulk-error">
                    File size must be smaller than 10 MB.
                </div>
            `;

            csvFileInput.value = "";
            return;
        }

        const sizeInMB = (file.size / (1024 * 1024)).toFixed(2);

        selectedFile.textContent =
            `Selected: ${file.name} (${sizeInMB} MB)`;

    });

}


// Handle CSV submission

if (bulkForm) {

    bulkForm.addEventListener("submit", async function (event) {

        event.preventDefault();

        const file = csvFileInput.files[0];

        if (!file) {

            bulkResult.innerHTML = `
                <div class="bulk-error">
                    Please select a CSV file first.
                </div>
            `;

            return;
        }

        if (!file.name.toLowerCase().endsWith(".csv")) {

            bulkResult.innerHTML = `
                <div class="bulk-error">
                    Only CSV files are allowed.
                </div>
            `;

            return;
        }

        if (file.size > 10 * 1024 * 1024) {

            bulkResult.innerHTML = `
                <div class="bulk-error">
                    File size must be smaller than 10 MB.
                </div>
            `;

            return;
        }

        // Prepare FormData

        const formData = new FormData();
        formData.append("file", file);

        // Loading state

        bulkSubmitButton.disabled = true;
        bulkSubmitButton.textContent = "Processing...";

        bulkResult.innerHTML = `
            <div class="bulk-loading">
                Please wait. Your CSV file is being processed
                by the machine learning models...
            </div>
        `;

        try {

            const response = await fetch(
                `${API_URL}/predict-csv`,
                {
                    method: "POST",
                    body: formData
                }
            );

            // Handle backend errors

            if (!response.ok) {

                const errorText = await response.text();

                let errorMessage = errorText;

                try {
                    const errorData = JSON.parse(errorText);

                    errorMessage =
                        typeof errorData.detail === "string"
                            ? errorData.detail
                            : JSON.stringify(errorData.detail || errorData);

                } catch {
                    // Keep original error text
                }

                throw new Error(
                    errorMessage || "CSV prediction failed."
                );
            }

            // Get prediction CSV as Blob

            const resultBlob = await response.blob();

            if (!resultBlob.size) {
                throw new Error("The server returned an empty CSV file.");
            }

            // Create downloadable file

            const downloadURL = URL.createObjectURL(resultBlob);

            const downloadLink = document.createElement("a");

            downloadLink.href = downloadURL;
            downloadLink.download = "house_predictions.csv";

            document.body.appendChild(downloadLink);

            // Trigger download

            downloadLink.click();

            document.body.removeChild(downloadLink);

            // Show success message

            bulkResult.innerHTML = `
                <div class="bulk-success">

                    <h3>Prediction Successful!</h3>

                    <p>
                        Your CSV file has been processed successfully.
                    </p>

                    <p>
                        The predicted results have been downloaded.
                    </p>

                    <a
                        href="${downloadURL}"
                        download="house_predictions.csv"
                        class="download-btn"
                    >
                        Download Prediction CSV Again
                    </a>

                </div>
            `;

            // Keep URL valid while the download link is displayed

            const oldURL = downloadURL;

            setTimeout(() => {
                URL.revokeObjectURL(oldURL);
            }, 60000);

        } catch (error) {

            bulkResult.innerHTML = `
                <div class="bulk-error">
                    <strong>Prediction Failed</strong>
                    <p>${escapeHTML(error.message)}</p>
                </div>
            `;

            console.error("Bulk Prediction Error:", error);

        } finally {

            bulkSubmitButton.disabled = false;
            bulkSubmitButton.textContent = "Upload & Predict";

        }

    });

}


// Prevent error messages from being interpreted as HTML

function escapeHTML(value) {

    return String(value).replace(/[&<>"']/g, function (character) {

        const entities = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        };

        return entities[character];

    });

}


// lowest growth propety report file csv


// ========================================
// ANALYTICS CSV ANALYSIS
// ========================================

const analyticsForm = document.getElementById("analyticsForm");
const analyticsFile = document.getElementById("analyticsFile");
const analyticsFileName = document.getElementById("analyticsFileName");
const analyticsButton = document.getElementById("analyticsButton");
const analyticsMessage = document.getElementById("analyticsMessage");
const analyticsResults = document.getElementById("analyticsResults");


// Format price in Indian currency

function formatAnalyticsPrice(price) {

    return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 0
    }).format(price);

}


// Display selected file

if (analyticsFile) {

    analyticsFile.addEventListener("change", function () {

        const file = analyticsFile.files[0];

        analyticsMessage.innerHTML = "";
        analyticsResults.hidden = true;

        if (!file) {
            analyticsFileName.textContent = "No file selected";
            return;
        }

        if (!file.name.toLowerCase().endsWith(".csv")) {

            analyticsFileName.textContent = "Invalid file";

            analyticsMessage.innerHTML = `
                <div class="analytics-error">
                    Please select a valid CSV file.
                </div>
            `;

            analyticsFile.value = "";
            return;
        }

        if (file.size > 10 * 1024 * 1024) {

            analyticsMessage.innerHTML = `
                <div class="analytics-error">
                    File size must be smaller than 10 MB.
                </div>
            `;

            analyticsFile.value = "";
            return;
        }

        analyticsFileName.textContent =
            `Selected: ${file.name}`;

    });

}


// Submit CSV for analysis

if (analyticsForm) {

    analyticsForm.addEventListener("submit", async function (event) {

        event.preventDefault();

        const file = analyticsFile.files[0];

        if (!file) {

            analyticsMessage.innerHTML = `
                <div class="analytics-error">
                    Please select a CSV file first.
                </div>
            `;

            return;
        }

        const formData = new FormData();

        formData.append("file", file);

        analyticsButton.disabled = true;
        analyticsButton.textContent = "Analyzing...";

        analyticsResults.hidden = true;

        analyticsMessage.innerHTML = `
            <div class="analytics-loading">
                Analyzing property data. Please wait...
            </div>
        `;

        try {

            const response = await fetch(
                `${API_URL}/analyze-csv`,
                {
                    method: "POST",
                    body: formData
                }
            );

            const data = await response.json();

            if (!response.ok) {

                let errorMessage = data.detail;

                if (typeof errorMessage !== "string") {
                    errorMessage = JSON.stringify(errorMessage);
                }

                throw new Error(
                    errorMessage || "Analysis failed."
                );
            }

            // Display all analytics results

            displayAnalytics(data);

            analyticsMessage.innerHTML = `
                <div class="bulk-success">
                    CSV analysis completed successfully!
                </div>
            `;

        } catch (error) {

            analyticsMessage.innerHTML = `
                <div class="analytics-error">
                    <strong>Analysis Failed</strong>
                    <p>${escapeHTML(error.message)}</p>
                </div>
            `;

            console.error("Analytics Error:", error);

        } finally {

            analyticsButton.disabled = false;
            analyticsButton.textContent = "Analyze Data";

        }

    });

}


// Display analytics data

function displayAnalytics(data) {

    const trends = data.trend_distribution;

    // Main statistics

    document.getElementById("totalProperties").textContent =
        data.total_properties;

    document.getElementById("averagePrice").textContent =
        formatAnalyticsPrice(data.average_predicted_price_inr);

    document.getElementById("averagePrice6m").textContent =
        formatAnalyticsPrice(data.average_predicted_price_6m_inr);

    document.getElementById("averagePrice12m").textContent =
        formatAnalyticsPrice(data.average_predicted_price_12m_inr);


    // Growth statistics

    document.getElementById("growth6m").textContent =
        `${data.average_growth_6m_percent}%`;

    document.getElementById("growth12m").textContent =
        `${data.average_growth_12m_percent}%`;


    // Trend distribution

    document.getElementById("risingCount").textContent =
        trends.rising;

    document.getElementById("stableCount").textContent =
        trends.stable;

    document.getElementById("fallingCount").textContent =
        trends.falling;


    // Highest growth property

    document.getElementById("highestProperty").textContent =
        `${data.highest_growth_property.city}, ${data.highest_growth_property.locality}`;

    document.getElementById("highestGrowth").textContent =
        `+${data.highest_growth_property.growth_percent}%`;


    // Lowest growth property

    document.getElementById("lowestProperty").textContent =
        `${data.lowest_growth_property.city}, ${data.lowest_growth_property.locality}`;

    document.getElementById("lowestGrowth").textContent =
        `${data.lowest_growth_property.growth_percent}%`;


    // Show results

    analyticsResults.hidden = false;

    analyticsResults.scrollIntoView({
        behavior: "smooth",
        block: "start"
    });

}
