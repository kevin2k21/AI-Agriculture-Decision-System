# AI Agriculture Decision Support System (AI-ADSS) - Hackathon Dashboard

A modern, storytelling-driven AI Agriculture Dashboard built for hackathon judge presentations. It connects precision farm data enrichment (`/farm-profiles/enrich`), decision microservices, and interactive data visualizations into an intuitive 20-second decision summary.

---

## 🌟 Hackathon Judging Highlights (20-Second WOW Factor)

1. **20-Second Storytelling Hero Banner**: Immediately answers the 6 core questions judges look for:
   - **What is the best crop?**: Groundnut (Rank #1) / Hybrid Maize
   - **Why did the AI choose it?**: Soil pH 6.5, forecast price peak, and water compatibility
   - **How much more profit does it generate?**: ₹1,87,200 INR (**+10.9% / +₹18,400 INR gain**)
   - **What are the biggest risks?**: Stale weather snapshot warning & estimated market demand proxy
   - **How confident is the AI?**: **84% (HIGH)** backed by Soil Health Card data
   - **What should the farmer do next?**: Apply 54 kg/ha DAP basal dose & plan staggered market delivery

2. **Interactive Visual Components**:
   - **Farm Agronomic Spectrum (5-Axis Radar Chart)**: Visualizes Soil Quality, Weather, Water Security, Market Demand, and Crop Suitability.
   - **Profit Strategy Comparison**: Direct immediate sale vs AI staggered multi-mandi allocation strategy.
   - **Sowing-to-Harvest Timeline**: Interactive 4-stage farming progress schedule (0 to 115 Days).
   - **14-Day Weather Outlook Strip**: Precipitation forecasts, temperature ranges, and field operation suitability tags.
   - **Overall Farm Health Gauge**: Animated circular score meter (0–100) with dynamic status color coding.

3. **Presentation & Control Features**:
   - **Pre-loaded Demo Presets**: Toggle between *"📍 Location-Only Demo"* (Thanjavur) and *"🧪 Smart Profile"* (Coimbatore with Soil Card).
   - **Theme Switcher**: Dark Glassmorphic & High-Contrast Light mode.
   - **JSON Export & PDF Report Generator**: Instant download of raw AI payloads and executive agronomist report modals.
   - **Live Backend API Integration**: Option to query live `/farm-profiles/enrich` endpoint with automatic mock fallback.

---

## 🚀 How to Run the Dashboard

### Option 1: Direct Browser Launch
Open `frontend/index.html` directly in any web browser (Chrome, Edge, Firefox, Safari).

### Option 2: Run with Backend Server
1. Start the farm profile enrichment backend server:
   ```bash
   npm run start:profile-enrichment
   ```
2. Open `frontend/index.html` in your browser. The dashboard will automatically detect the server at `http://localhost:3000/farm-profiles/enrich` and enable live coordinate analysis!
