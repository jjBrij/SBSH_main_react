 import React, { useEffect, useRef } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { printAuthorityLetterApi } from "./PrintService";

// =========================================================
// ✅ MODULE CACHE — ek dafa load, hamesha ready
// =========================================================
let jsPDFPromise = null;
let bgImagePromise = null;

const loadImageCached = (src) => {
    if (!src) return Promise.reject(new Error("Image URL empty hai."));
    return new Promise((resolve, reject) => {
        const image = new Image();
        image.crossOrigin = "anonymous";
        image.onload = () => resolve(image);
        image.onerror = () =>
            reject(new Error(`Image load nahi hui: ${src}`));
        image.src = src;
    });
};

const getJsPDF = () => {
    if (!jsPDFPromise) {
        jsPDFPromise = import("jspdf").then((mod) => mod.jsPDF);
    }
    return jsPDFPromise;
};

const getBgImage = () => {
    if (!bgImagePromise) {
        bgImagePromise = loadImageCached(
            "/assets/Documents/AuthorityLetter1.webp"
        );
    }
    return bgImagePromise;
};

// ✅ List page se call karo — background mein warm up
export const preloadPdfAssets = () => {
    getJsPDF().catch(() => {});
    getBgImage().catch(() => {});
};

// =========================================================
// COMPONENT
// =========================================================
const AuthorityLetterPrint = () => {
    const location = useLocation();
    const id = location.state?.id;
    const targetTab = location.state?.targetTab || null;

    const navigate = useNavigate();
    const printedId = useRef(null);

    const PAGE_WIDTH = 210;
    const PAGE_HEIGHT = 297;
    const PRINT_MARGIN = 5;
    const INNER_WIDTH = PAGE_WIDTH - PRINT_MARGIN * 2;
    const INNER_HEIGHT = PAGE_HEIGHT - PRINT_MARGIN * 2;
    const getX = (p) => PRINT_MARGIN + (p / 100) * INNER_WIDTH;
    const getY = (p) => PRINT_MARGIN + (p / 100) * INNER_HEIGHT;

    const FONT_SIZE = 18;
    const TEXT_SCALE = 4;
    const FONT_COLOR = "#000000";

    const goBackToPreviousPage = () => {
        if (window.history.length > 1) {
            navigate(-1);
        } else {
            const roleId = String(
                localStorage.getItem("RoleId") || ""
            ).trim();
            if (roleId === "5") navigate("/confirm-addmissions", { replace: true });
            else if (roleId === "33") navigate("/student-print-list", { replace: true });
            else navigate("/", { replace: true });
        }
    };

    useEffect(() => {
        if (!id) {
            alert("Authority Letter ID nahi mili.");
            goBackToPreviousPage();
            return;
        }
        if (printedId.current === id) return;
        printedId.current = id;
        printAuthorityLetter(id);
        // eslint-disable-next-line
    }, [id]);

    const getImageFormat = (src) => {
        if (!src) return "PNG";
        const v = src.toLowerCase();
        if (
            v.startsWith("data:image/jpeg") ||
            v.startsWith("data:image/jpg") ||
            v.includes(".jpg") ||
            v.includes(".jpeg")
        ) return "JPEG";
        return "PNG";
    };

    const isHindiText = (text) => /[\u0900-\u097F]/.test(text);

    const drawImage = async (pdf, field, imageName) => {
        if (!field?.image) return;
        try {
            const image = await loadImageCached(field.image);
            const x = getX(field.x);
            const y = getY(field.y);
            const w = field.width || 25;
            const h = field.height || 25;
            pdf.addImage(
                image, getImageFormat(field.image),
                x - w / 2, y - h / 2, w, h, undefined, "FAST"
            );
        } catch (err) {
            console.error(`${imageName} add nahi hui:`, err);
        }
    };

    const createHindiTextImage = (field) => {
        const text = String(field?.text || "").trim();
        if (!text) return null;

        const scale = TEXT_SCALE;
        const fontSize = (field.fontSize || FONT_SIZE) * scale;
        const maxWidthPx = (field.maxWidth || 100) * 3.779527559 * scale;

        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d", { alpha: true });
        if (!ctx) return null;

        const fontFamily =
            field.fontFamily ||
            '"Arial Unicode MS", "Noto Sans Devanagari", "Mangal", sans-serif';
        const fontStyle = field.fontStyle || "normal";

        ctx.font = `${fontStyle} ${fontSize}px ${fontFamily}`;
        let measuredWidth = ctx.measureText(text).width;
        let finalFontSize = fontSize;

        if (measuredWidth > maxWidthPx) {
            finalFontSize = Math.max(
                8 * scale,
                fontSize * (maxWidthPx / measuredWidth)
            );
            ctx.font = `${fontStyle} ${finalFontSize}px ${fontFamily}`;
            measuredWidth = ctx.measureText(text).width;
        }

        const hp = 8 * scale;
        const vp = 20 * scale;
        canvas.width = Math.ceil(measuredWidth + hp);
        canvas.height = Math.ceil(finalFontSize + vp);

        const dc = canvas.getContext("2d", { alpha: true });
        if (!dc) return null;
        dc.clearRect(0, 0, canvas.width, canvas.height);
        dc.font = `${fontStyle} ${finalFontSize}px ${fontFamily}`;
        dc.fillStyle = FONT_COLOR;
        dc.textBaseline = "alphabetic";
        dc.textAlign = field.align || "center";

        let drawX = canvas.width / 2;
        if (field.align === "left") drawX = hp / 2;
        if (field.align === "right") drawX = canvas.width - hp / 2;
        const drawY = canvas.height / 2 + finalFontSize / 3;
        dc.fillText(text, drawX, drawY);

        return {
            image: canvas.toDataURL("image/png"),
            width: canvas.width,
            height: canvas.height,
        };
    };

    const drawHindiText = (pdf, field) => {
        const img = createHindiTextImage(field);
        if (!img) return;

        const x = getX(field.x);
        const y = getY(field.y);
        const pxToMm = 25.4 / (96 * TEXT_SCALE);
        let w = img.width * pxToMm;
        let h = img.height * pxToMm;

        const maxW = Math.min(field.maxWidth || INNER_WIDTH, INNER_WIDTH);
        if (w > maxW) {
            const r = maxW / w;
            w = maxW;
            h *= r;
        }

        let drawX = x;
        if (field.align === "center") drawX = x - w / 2;
        else if (field.align === "right") drawX = x - w;

        pdf.addImage(img.image, "PNG", drawX, y - h / 2, w, h, undefined, "FAST");
    };

    const drawEnglishText = (pdf, field) => {
        if (!field?.text) return;
        const text = String(field.text).trim();
        if (!text) return;

        const x = getX(field.x);
        const y = getY(field.y);
        const fontSize = field.fontSize || FONT_SIZE;
        const fontStyle = field.fontStyle || "normal";

        pdf.setFont("helvetica", fontStyle === "bold" ? "bold" : "normal");
        pdf.setFontSize(fontSize);
        pdf.setTextColor(0, 0, 0);
        pdf.text(text, x, y, { align: field.align || "left" });
    };

    const drawText = (pdf, field) => {
        if (!field?.text) return;
        const text = String(field.text).trim();
        if (!text) return;

        if (field.wrapWords && field.wrapWords > 0) {
            const words = text.split(/\s+/);
            const lines = [];
            for (let i = 0; i < words.length; i += field.wrapWords) {
                lines.push(words.slice(i, i + field.wrapWords).join(" "));
            }
            const lh = field.lineHeight || 2.5;
            lines.forEach((line, index) => {
                const lf = { ...field, text: line, y: field.y + index * lh };
                if (isHindiText(line)) drawHindiText(pdf, lf);
                else drawEnglishText(pdf, lf);
            });
            return;
        }

        if (isHindiText(text)) drawHindiText(pdf, field);
        else drawEnglishText(pdf, field);
    };

    // ==========================================
    // PRINT — parallel + cached, no UI
    // ==========================================
    const printAuthorityLetter = async (authorityId) => {
        try {
            // ✅ Teeno ek saath parallel
            const [result, JsPDF, bgImage] = await Promise.all([
                printAuthorityLetterApi(authorityId),
                getJsPDF(),
                getBgImage(),
            ]);

            if (!result) {
                alert("Authority Letter data nahi mila.");
                goBackToPreviousPage();
                return;
            }

            const FIELDS = {
                registrationLine: { text: result.registrationLine || "", x: 10, y: 20, align: "left", maxWidth: 180, fontSize: 14, fontStyle: "bold", fontFamily: "Arial" },
                enrollmentNo: { text: result.enrollmentNo || "", x: 40, y: 20.5, align: "left", maxWidth: 70, fontSize: 10, fontStyle: "bold", fontFamily: "Arial" },
                certificateTitle: { text: result.certificateTitle || "", x: 50, y: 24, align: "center", maxWidth: 180, fontSize: 20, fontStyle: "bold", fontFamily: "Arial" },
                certifyLine: { text: result.certifyLine || "", x: 50, y: 29, align: "center", maxWidth: 180, fontSize: 16, fontStyle: "bold", fontFamily: "Arial" },
                fatherName: { text: result.fatherName || "", x: 50, y: 33, align: "center", maxWidth: 100, fontSize: 16, fontStyle: "bold", fontFamily: "Arial" },
                relacition: { text: result.relacition || "", x: 50, y: 36, align: "center", maxWidth: 100, fontSize: 13, fontStyle: "bold", fontFamily: "Arial" },
                fatherName1: { text: result.fatherName1 || "", x: 50, y: 39, align: "center", maxWidth: 100, fontSize: 16, fontStyle: "bold", fontFamily: "Arial" },
                nametext: { text: "Centre Name : ", x: 7, y: 45, align: "left", maxWidth: 100, fontSize: 13, fontStyle: "bold", wrapWords: 10, lineHeight: 2.5, fontFamily: "Arial" },
                name: { text: result.name || "", x: 23, y: 45, align: "left", maxWidth: 100, fontSize: 13, fontStyle: "bold", wrapWords: 6, lineHeight: 2.5, fontFamily: "Arial" },
                addressresult: { text: "Address : ", x: 7, y: 49.5, align: "left", maxWidth: 150, fontSize: 13, fontStyle: "bold", fontFamily: "Arial", wrapWords: 10, lineHeight: 2.5 },
                address: { text: result.address || "", x: 18, y: 49.5, align: "left", maxWidth: 150, fontSize: 11, fontStyle: "normal", fontFamily: "Arial", wrapWords: 10, lineHeight: 2 },
                centreAddress: { text: result.centreAddress || "", x: 50, y: 54, align: "center", maxWidth: 180, fontSize: 18, fontStyle: "normal", fontFamily: "Arial", wrapWords: 10, lineHeight: 3 },
                entityType: { text: result.entityType || "", x: 50, y: 58, align: "center", maxWidth: 100, fontSize: 18, fontStyle: "bold", fontFamily: "Arial", wrapWords: 5, lineHeight: 2.5 },
                appointedLine: { text: result.appointedLine || "", x: 50, y: 62, align: "center", maxWidth: 180, fontSize: 14, fontStyle: "normal", fontFamily: "Arial", wrapWords: 8, lineHeight: 3 },
                endDate: { text: result.endDate || "", x: 50, y: 69, align: "center", maxWidth: 100, fontSize: 14, fontStyle: "bold", fontFamily: "Arial" },
                centreName: { text: result.centreName || "", x: 50, y: 75, align: "center", maxWidth: 100, fontSize: 18, fontStyle: "bold", fontFamily: "Arial", wrapWords: 5, lineHeight: 2.5 },
                selfImage: { image: result.selfImage || "", x: 11, y: 81, width: 25, height: 30 },
                qrImage: { image: result.qrimage || "", x: 89, y: 92, width: 25, height: 25 },
                signatoryLine: { text: result.signatoryLine || "", x: 83, y: 85, align: "center", maxWidth: 80, fontSize: 14, fontStyle: "bold", fontFamily: "Arial" },
                officeAddress: { text: result.officeAddress || "", x: 50, y: 89, align: "center", maxWidth: 180, fontSize: 12, fontStyle: "bold", fontFamily: "Arial" },
                corporateOffice: { text: result.corporateOffice || "", x: 50, y: 91, align: "center", maxWidth: 180, fontSize: 12, fontStyle: "bold", fontFamily: "Arial" },
                emailLine: { text: result.emailLine || "", x: 50, y: 93, align: "center", maxWidth: 180, fontSize: 11, fontStyle: "bold", fontFamily: "Arial" },
                websiteLine: { text: result.websiteLine || "", x: 50, y: 95, align: "center", maxWidth: 180, fontSize: 11, fontStyle: "bold", fontFamily: "Arial" },
            };

            const pdf = new JsPDF({
                orientation: "portrait",
                unit: "mm",
                format: [PAGE_WIDTH, PAGE_HEIGHT],
                compress: true,
            });

            pdf.addImage(
                bgImage, "JPEG",
                PRINT_MARGIN, PRINT_MARGIN,
                INNER_WIDTH, INNER_HEIGHT,
                undefined, "FAST"
            );

            if (FIELDS.selfImage?.image) await drawImage(pdf, FIELDS.selfImage, "Student Image");
            if (FIELDS.qrImage?.image) await drawImage(pdf, FIELDS.qrImage, "QR Image");

            [
                FIELDS.name, FIELDS.nametext, FIELDS.address, FIELDS.addressresult,
                FIELDS.endDate, FIELDS.fatherName, FIELDS.relacition, FIELDS.fatherName1,
                FIELDS.entityType, FIELDS.centreName, FIELDS.enrollmentNo,
                FIELDS.registrationLine, FIELDS.certificateTitle, FIELDS.certifyLine,
                FIELDS.centreAddress, FIELDS.appointedLine, FIELDS.signatoryLine,
                FIELDS.officeAddress, FIELDS.corporateOffice, FIELDS.emailLine,
                FIELDS.websiteLine,
            ].forEach((f) => { if (f?.text) drawText(pdf, f); });

            const pdfBlob = pdf.output("blob");
            const pdfUrl = URL.createObjectURL(pdfBlob);

            // ✅ Agar list page ne blank tab khola — wahi use karo
            let newTab = null;
            if (targetTab && !targetTab.closed) {
                newTab = targetTab;
                newTab.location.href = pdfUrl;
            } else {
                newTab = window.open(pdfUrl, "_blank");
            }

            if (!newTab) {
                URL.revokeObjectURL(pdfUrl);
                alert("Popup blocked hai. Browser mein popup allow karo.");
                goBackToPreviousPage();
                return;
            }

            const checkPdfClosed = setInterval(() => {
                if (newTab.closed) {
                    clearInterval(checkPdfClosed);
                    URL.revokeObjectURL(pdfUrl);
                    goBackToPreviousPage();
                }
            }, 500);

            setTimeout(() => {
                clearInterval(checkPdfClosed);
                URL.revokeObjectURL(pdfUrl);
            }, 60 * 60 * 1000);
        } catch (error) {
            console.error("Authority Letter PDF Error:", error);
            alert(error?.message || "PDF banane mein error aa gaya.");
            goBackToPreviousPage();
        }
    };

    return null;
};

export default AuthorityLetterPrint;