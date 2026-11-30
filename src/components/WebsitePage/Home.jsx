
import React, { useState, lazy, Suspense } from "react";

import SliderPage from "./SliderPage";
import EducationalStatistics from "./EducationalStatistics";
import Announcement from "./Announcement";

const WhyChosseUs = lazy(() => import("./WhyChosseUs"));
const ProgrammeListing = lazy(() => import("./ProgrammeListing"));
const ExpertQueryForm = lazy(() => import("../WebsiteForms/ExpertQueryForm"));
const SocialAppLinks = lazy(() => import("./SocialAppLinks"));
const Testimonial = lazy(() => import("./Testimonial"));
const ModelPage = lazy(() => import("./ModelPage"));

const SectionLoader = () => (
    <div style={{
        minHeight: "300px",
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        padding: "40px"
    }}>
        <div
            className="spinner-border text-primary"
            role="status"
            style={{ width: "3rem", height: "3rem" }}
        >
            <span className="visually-hidden">Loading...</span>
        </div>
    </div>
);

function Home() {
    // Popup immediately open
    const [showModal, setShowModal] = useState(true);

    return (
        <>
            <SliderPage />
            <EducationalStatistics />
            <Announcement />

            <Suspense fallback={<SectionLoader />}>
                <WhyChosseUs />
                <ProgrammeListing />
                <ExpertQueryForm />
                <SocialAppLinks />
                <Testimonial />
            </Suspense>

            {/* Enquiry Popup */}
            <Suspense fallback={null}>
                <ModelPage
                    isOpen={showModal}
                    onClose={() => setShowModal(false)}
                />
            </Suspense>
        </>
    );
}

export default Home;
