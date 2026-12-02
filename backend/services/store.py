from __future__ import annotations

import csv
from datetime import datetime, timezone
import json
from pathlib import Path
import random
from typing import Dict, List, Optional
import uuid

from backend.domain.models import (
    AllocationRunResult,
    AuditLogEntry,
    Faculty,
    FacultyAssessmentEvidence,
    MentoringStyle,
    PairwiseCompatibility,
    QuestionItem,
    Student,
    WeightConfig,
)

DATA_DIR = Path(__file__).resolve().parent.parent / "data"
STATE_FILE = DATA_DIR / "state.json"


def _seed_faculty() -> List[Faculty]:
    return [
        Faculty(
            faculty_id="FAC-A",
            name="Dr. Aravind Nair",
            department="Computer Science & Engineering",
            expertise_areas=["Deep Learning", "Computer Vision", "Neural Architectures", "PyTorch", "LLMs"],
            eligible_domains=["Artificial Intelligence", "Computer Vision"],
            mentoring_style=MentoringStyle.INDEPENDENT,
            max_capacity=3,
            available=True,
            availability_slot="Morning",
            guidance_samples={
                "Artificial Intelligence": (
                    "Independent Research Brief: Diagnose generalization failure by inspecting training vs. validation "
                    "loss curves, checking for data leakage across splits, and applying L2 regularization or dropout."
                ),
                "Computer Vision": (
                    "Independent Research Brief: Audit augmentation pipelines and feature-map activations before tuning "
                    "backbone capacity."
                ),
            },
        ),
        Faculty(
            faculty_id="FAC-B",
            name="Prof. Bhavna Rao",
            department="Data Science & Analytics",
            expertise_areas=[
                "Machine Learning",
                "Statistical Validation",
                "Model Evaluation",
                "Overfitting Prevention",
                "Feature Engineering",
            ],
            eligible_domains=["Artificial Intelligence", "Data Science"],
            mentoring_style=MentoringStyle.STRUCTURED,
            max_capacity=4,
            available=True,
            availability_slot="Morning",
            guidance_samples={
                "Artificial Intelligence": (
                    "Structured 3-Step Framework: (1) Compare train vs. test error gap — >15% indicates high variance "
                    "(overfitting). (2) Verify zero target leakage before splitting with Stratified K-Fold CV. "
                    "(3) Tune regularization & early stopping on a held-out validation fold."
                ),
                "Data Science": (
                    "Structured 3-Step Framework: (1) Profile missingness & class imbalance first. (2) Use precision-recall "
                    "AUC over raw accuracy for skewed targets. (3) Validate with temporal or grouped splits."
                ),
            },
        ),
        Faculty(
            faculty_id="FAC-C",
            name="Dr. Chetan Mehta",
            department="Information Security & AI",
            expertise_areas=[
                "Applied AI",
                "Data Science",
                "Cybersecurity",
                "Threat Detection",
                "Anomaly Detection",
            ],
            eligible_domains=["Artificial Intelligence", "Data Science", "Cybersecurity"],
            mentoring_style=MentoringStyle.EXAMPLE_BASED,
            max_capacity=3,
            available=True,
            availability_slot="Morning",
            guidance_samples={
                "Artificial Intelligence": (
                    "Worked Example: Suppose a fraud classifier hits 99% train accuracy but 55% test accuracy. "
                    "Inspecting the pipeline reveals StandardScaler was fit on the full dataset before train_test_split. "
                    "Fixing the Pipeline inside cross_val_score eliminates leakage and restores test generalization."
                ),
                "Cybersecurity": (
                    "Worked Example: When an IDS flags 40% false positives, shift from static thresholds to "
                    "Isolation Forest trained only on verified benign traffic baselines."
                ),
            },
        ),
        Faculty(
            faculty_id="FAC-D",
            name="Prof. Divya Kulkarni",
            department="Distributed & Cloud Systems",
            expertise_areas=[
                "Cloud Systems",
                "Distributed Computing",
                "MLOps",
                "Kubernetes",
                "Cybersecurity",
            ],
            eligible_domains=["Cloud Systems", "Cybersecurity", "Data Science"],
            mentoring_style=MentoringStyle.STRUCTURED,
            max_capacity=3,
            available=True,
            availability_slot="Morning",
            guidance_samples={
                "Cloud Systems": (
                    "Structured Architecture Checklist: (1) Define SLO latency & throughput bounds. (2) Isolate stateful "
                    "queues from stateless workers. (3) Add idempotency keys & circuit breakers before autoscaling."
                ),
                "Data Science": (
                    "Structured Pipeline Checklist: Separate offline feature backfill from online low-latency serving."
                ),
            },
        ),
    ]


def _seed_students() -> List[Student]:
    return [
        Student(
            student_id="ST101",
            name="Aarav Sharma",
            email="aarav.sharma@university.edu",
            cgpa=8.4,
            project_domain="Artificial Intelligence",
            project_interest="Explainable Machine Learning",
            claimed_skills=["Python", "ML", "TensorFlow"],
            project_description="Building an explainable healthcare triage classifier using deep neural networks.",
            ranked_preferences=["FAC-A", "FAC-B", "FAC-C"],
            availability_slot="Morning",
            assessment_completed=True,
            verified_skills=["Python", "Model Evaluation"],
            knowledge_gaps=["Statistical Validation", "Overfitting Prevention"],
            missing_evidence=False,
        ),
        Student(
            student_id="ST102",
            name="Meera Krishnan",
            email="meera.k@university.edu",
            cgpa=9.1,
            project_domain="Artificial Intelligence",
            project_interest="Computer Vision & Neural Architectures",
            claimed_skills=["PyTorch", "Deep Learning", "Computer Vision"],
            project_description="Real-time defect detection on PCB boards using vision transformers.",
            ranked_preferences=["FAC-A", "FAC-C", "FAC-B"],
            availability_slot="Morning",
            assessment_completed=True,
            verified_skills=["Deep Learning", "PyTorch", "Computer Vision"],
            knowledge_gaps=["Model Calibration"],
            missing_evidence=False,
        ),
        Student(
            student_id="ST103",
            name="Rohan Deshmukh",
            email="rohan.d@university.edu",
            cgpa=7.8,
            project_domain="Data Science",
            project_interest="Customer Churn & Feature Engineering",
            claimed_skills=["Python", "Pandas", "Deep Learning"],
            project_description="Predicting telecom churn with gradient boosted trees and SHAP.",
            ranked_preferences=["FAC-A", "FAC-B", "FAC-C"],
            availability_slot="Morning",
            assessment_completed=True,
            verified_skills=["Feature Engineering", "Machine Learning"],
            knowledge_gaps=["Statistical Validation", "Overfitting Prevention"],
            missing_evidence=False,
        ),
        Student(
            student_id="ST104",
            name="Ananya Iyer",
            email="ananya.iyer@university.edu",
            cgpa=8.7,
            project_domain="Cybersecurity",
            project_interest="AI-Driven Intrusion Detection",
            claimed_skills=["Network Security", "Python", "Anomaly Detection"],
            project_description="Detecting zero-day lateral movement in enterprise networks.",
            ranked_preferences=["FAC-C", "FAC-D", "FAC-B"],
            availability_slot="Morning",
            assessment_completed=True,
            verified_skills=["Threat Detection", "Anomaly Detection"],
            knowledge_gaps=["Cloud Systems"],
            missing_evidence=False,
        ),
        Student(
            student_id="ST105",
            name="Kabir Verma",
            email="kabir.v@university.edu",
            cgpa=8.9,
            project_domain="Artificial Intelligence",
            project_interest="LLM Retrieval & Evaluation",
            claimed_skills=["LLMs", "PyTorch", "Deep Learning"],
            project_description="Benchmarking RAG hallucination rates in domain-specific QA.",
            ranked_preferences=["FAC-A", "FAC-B", "FAC-C"],
            availability_slot="Morning",
            assessment_completed=True,
            verified_skills=["LLMs", "Deep Learning"],
            knowledge_gaps=["Statistical Validation"],
            missing_evidence=False,
        ),
        Student(
            student_id="ST106",
            name="Sneha Patel",
            email="sneha.p@university.edu",
            cgpa=8.2,
            project_domain="Data Science",
            project_interest="Time Series Demand Forecasting",
            claimed_skills=["SQL", "Python", "Statistics"],
            project_description="Multi-horizon retail inventory forecasting with conformal intervals.",
            ranked_preferences=["FAC-B", "FAC-C", "FAC-D"],
            availability_slot="Morning",
            assessment_completed=True,
            verified_skills=["Statistical Validation", "Feature Engineering"],
            knowledge_gaps=["Overfitting Prevention"],
            missing_evidence=False,
        ),
        Student(
            student_id="ST107",
            name="Vikram Joshi",
            email="vikram.j@university.edu",
            cgpa=7.5,
            project_domain="Cloud Systems",
            project_interest="Serverless Autoscaling & MLOps",
            claimed_skills=["Docker", "Kubernetes", "Python"],
            project_description="Low-latency model serving with predictive pod autoscaling.",
            ranked_preferences=["FAC-D", "FAC-C", "FAC-B"],
            availability_slot="Morning",
            assessment_completed=True,
            verified_skills=["Kubernetes", "Distributed Computing"],
            knowledge_gaps=["MLOps"],
            missing_evidence=False,
        ),
        Student(
            student_id="ST108",
            name="Neha Gupta",
            email="neha.g@university.edu",
            cgpa=8.5,
            project_domain="Artificial Intelligence",
            project_interest="Medical Imaging Segmentation",
            claimed_skills=["TensorFlow", "Computer Vision", "Python"],
            project_description="3D U-Net segmentation for early tumor boundary detection.",
            ranked_preferences=["FAC-A", "FAC-B", "FAC-C"],
            availability_slot="Morning",
            assessment_completed=True,
            verified_skills=["Computer Vision", "Model Evaluation"],
            knowledge_gaps=["Overfitting Prevention", "Statistical Validation"],
            missing_evidence=False,
        ),
        Student(
            student_id="ST109",
            name="Aditya Menon",
            email="aditya.m@university.edu",
            cgpa=8.0,
            project_domain="Cybersecurity",
            project_interest="Phishing & Threat Intelligence",
            claimed_skills=["Python", "NLP", "Threat Detection"],
            project_description="Real-time URL & email payload classification using graph features.",
            ranked_preferences=["FAC-C", "FAC-D"],
            availability_slot="Morning",
            assessment_completed=True,
            verified_skills=["Threat Detection", "Applied AI"],
            knowledge_gaps=["Anomaly Detection"],
            missing_evidence=False,
        ),
        Student(
            student_id="ST110",
            name="Priya Nair",
            email="priya.n@university.edu",
            cgpa=8.6,
            project_domain="Cloud Systems",
            project_interest="Fault-Tolerant Event Streaming",
            claimed_skills=["Kafka", "Distributed Computing", "Go"],
            project_description="Designing exactly-once telemetry pipelines across multi-region clusters.",
            ranked_preferences=["FAC-D", "FAC-C"],
            availability_slot="Morning",
            assessment_completed=True,
            verified_skills=["Distributed Computing", "Cloud Systems"],
            knowledge_gaps=["Cybersecurity"],
            missing_evidence=False,
        ),
        Student(
            student_id="ST111",
            name="Siddharth Rao",
            email="siddharth.r@university.edu",
            cgpa=7.9,
            project_domain="Data Science",
            project_interest="Fraud & Anomaly Scoring",
            claimed_skills=["Python", "Scikit-Learn", "SQL"],
            project_description="Imbalanced payment fraud detection with cost-sensitive learning.",
            ranked_preferences=["FAC-C", "FAC-B", "FAC-D"],
            availability_slot="Morning",
            assessment_completed=True,
            verified_skills=["Anomaly Detection", "Feature Engineering"],
            knowledge_gaps=["Statistical Validation"],
            missing_evidence=False,
        ),
        Student(
            student_id="ST112",
            name="Zoya Khan",
            email="zoya.k@university.edu",
            cgpa=8.3,
            project_domain="Artificial Intelligence",
            project_interest="Adaptive Learning & NLP",
            claimed_skills=["Python", "NLP", "Machine Learning"],
            project_description="Automated essay feedback generation using fine-tuned encoders.",
            ranked_preferences=["FAC-B", "FAC-C", "FAC-A"],
            availability_slot="Morning",
            assessment_completed=False,
            verified_skills=[],
            knowledge_gaps=["Model Evaluation", "Statistical Validation"],
            missing_evidence=True,
        ),
    ]


def _seed_question_bank() -> List[QuestionItem]:
    return [
        # Artificial Intelligence
        QuestionItem(
            question_id="Q-AI-BASE-1",
            domain="Artificial Intelligence",
            skill_tag="Overfitting Prevention",
            stage="baseline",
            prompt="Your ML model achieves 99% training accuracy but only 55% testing accuracy. What is the primary issue?",
            options=[
                "Underfitting due to insufficient model capacity",
                "Severe overfitting / potential data leakage reducing generalization",
                "Learning rate is too small during final epoch",
                "Dataset has too many test samples",
            ],
            correct_index=1,
            explanation="A 44% train-test gap indicates high variance (overfitting) or leakage into training.",
        ),
        QuestionItem(
            question_id="Q-AI-BASE-2",
            domain="Artificial Intelligence",
            skill_tag="Statistical Validation",
            stage="baseline",
            prompt="Why should feature scaling (e.g. StandardScaler) be fit ONLY on the training fold?",
            options=[
                "To reduce RAM usage during inference",
                "To prevent test-set distribution statistics from leaking into training",
                "Because test data cannot be normalized",
                "To increase training accuracy artificially",
            ],
            correct_index=1,
            explanation="Fitting scalers on the full dataset leaks test mean/variance into the model.",
        ),
        QuestionItem(
            question_id="Q-AI-POST-1",
            domain="Artificial Intelligence",
            skill_tag="Overfitting Prevention",
            stage="post_guidance",
            prompt="After applying the guidance framework, which action best resolves a 98% train / 58% validation accuracy gap?",
            options=[
                "Add more polynomial features to the training set",
                "Use Stratified K-Fold CV with L2 regularization and early stopping",
                "Remove the validation set and train on 100% of data",
                "Increase batch size to match dataset size",
            ],
            correct_index=1,
            explanation="Stratified CV + regularization + early stopping directly curbs overfitting.",
        ),
        QuestionItem(
            question_id="Q-AI-POST-2",
            domain="Artificial Intelligence",
            skill_tag="Statistical Validation",
            stage="post_guidance",
            prompt="When evaluating a medical classifier with 3% positive cases, which metric pair is most reliable?",
            options=[
                "Raw accuracy and MSE",
                "PR-AUC and F1-score on stratified folds",
                "Training loss and R-squared",
                "Confusion matrix diagonal sum only",
            ],
            correct_index=1,
            explanation="PR-AUC and F1 capture minority-class precision and recall without accuracy illusion.",
        ),
        QuestionItem(
            question_id="Q-AI-TRANS-1",
            domain="Artificial Intelligence",
            skill_tag="Model Evaluation",
            stage="transfer",
            prompt="In a new patient-readmission dataset with multiple visits per patient, random row splitting gives 92% AUC but hospital deployment drops to 61%. Why?",
            options=[
                "Patient-level leakage across train and test splits",
                "The GPU ran out of floating-point precision",
                "Too many epochs were used in Adam",
                "One-hot encoding was used for categories",
            ],
            correct_index=0,
            explanation="Same-patient rows in both splits leak identity; GroupKFold by patient_id is required.",
        ),
        QuestionItem(
            question_id="Q-AI-TRANS-2",
            domain="Artificial Intelligence",
            skill_tag="Statistical Validation",
            stage="transfer",
            prompt="You observe a 2% improvement on a 50-sample validation set. What should you do before claiming a breakthrough?",
            options=[
                "Deploy immediately to production",
                "Run repeated CV / bootstrap confidence intervals to check statistical significance",
                "Tune hyperparameters directly on the test set",
                "Drop the hardest 10 samples",
            ],
            correct_index=1,
            explanation="Small validation sets have high variance; confidence intervals verify real gains.",
        ),
        QuestionItem(
            question_id="Q-AI-DEC-1",
            domain="Artificial Intelligence",
            skill_tag="Mentoring Alignment",
            stage="decision",
            prompt="Your baseline model fails validation 3 days before a milestone. How do you work with your faculty guide?",
            options=[
                "Submit only the 99% training accuracy plot",
                "Share the error-analysis table, leakage check, and 2 concrete ablation hypotheses",
                "Switch datasets silently without informing the guide",
                "Wait until the final defense to mention the issue",
            ],
            correct_index=1,
            explanation="Structured error analysis + concrete hypotheses enables rapid, effective mentorship.",
        ),
        # Data Science
        QuestionItem(
            question_id="Q-DS-BASE-1",
            domain="Data Science",
            skill_tag="Statistical Validation",
            stage="baseline",
            prompt="A churn dataset has 96% non-churn and 4% churn. A dummy model predicting 'no churn' gets 96% accuracy. What is missing?",
            options=[
                "More training epochs",
                "Class-imbalance metrics (Recall, PR-AUC) and stratified evaluation",
                "Higher learning rate",
                "Removing all categorical columns",
            ],
            correct_index=1,
            explanation="Accuracy is misleading under severe class imbalance.",
        ),
        QuestionItem(
            question_id="Q-DS-POST-1",
            domain="Data Science",
            skill_tag="Feature Engineering",
            stage="post_guidance",
            prompt="Following the guidance, how should you handle missing values in a skewed numerical feature before cross-validation?",
            options=[
                "Impute with global mean before splitting",
                "Wrap median imputation inside an sklearn Pipeline fit per fold",
                "Replace all missing values with 999999",
                "Drop the entire column regardless of signal",
            ],
            correct_index=1,
            explanation="Pipeline-scoped median imputation prevents leakage and handles skew.",
        ),
        QuestionItem(
            question_id="Q-DS-TRANS-1",
            domain="Data Science",
            skill_tag="Overfitting Prevention",
            stage="transfer",
            prompt="For a 12-month retail sales forecasting task, why does random K-Fold CV overestimate accuracy?",
            options=[
                "It leaks future temporal trends into past training folds",
                "It uses too few trees",
                "It normalizes dates incorrectly",
                "It ignores missing values",
            ],
            correct_index=0,
            explanation="Time-series data requires TimeSeriesSplit / expanding-window validation.",
        ),
        QuestionItem(
            question_id="Q-DS-DEC-1",
            domain="Data Science",
            skill_tag="Mentoring Alignment",
            stage="decision",
            prompt="When presenting conflicting feature-importance results (SHAP vs permutation), what is the best next step?",
            options=[
                "Pick whichever chart looks cleaner",
                "Check feature collinearity and discuss trade-offs with your guide",
                "Delete correlated features randomly",
                "Stop using explainability",
            ],
            correct_index=1,
            explanation="Collinearity explains divergence between SHAP and permutation importance.",
        ),
        # Cybersecurity
        QuestionItem(
            question_id="Q-CS-BASE-1",
            domain="Cybersecurity",
            skill_tag="Anomaly Detection",
            stage="baseline",
            prompt="Why do static signature rules fail against zero-day lateral movement?",
            options=[
                "They require GPU acceleration",
                "They only match known attack patterns, missing novel behavioral sequences",
                "They encrypt network packets",
                "They cannot read IP headers",
            ],
            correct_index=1,
            explanation="Zero-day attacks lack prior signatures, requiring behavioral anomaly baselines.",
        ),
        QuestionItem(
            question_id="Q-CS-POST-1",
            domain="Cybersecurity",
            skill_tag="Threat Detection",
            stage="post_guidance",
            prompt="How do you reduce false positives in an Isolation Forest IDS?",
            options=[
                "Train only on verified benign baseline traffic and calibrate contamination threshold",
                "Train on unlabeled mixed attack traffic without tuning",
                "Disable logging for port 443",
                "Lower precision threshold to 0.01",
            ],
            correct_index=0,
            explanation="Clean benign baselines and calibrated thresholds cut alert fatigue.",
        ),
        QuestionItem(
            question_id="Q-CS-TRANS-1",
            domain="Cybersecurity",
            skill_tag="Threat Detection",
            stage="transfer",
            prompt="An attacker mimics normal HTTP packet sizes while exfiltrating data at 3 AM. Which feature exposes this?",
            options=[
                "Packet size alone",
                "Temporal session entropy and off-hours destination novelty",
                "MAC address vendor prefix",
                "HTML title tag",
            ],
            correct_index=1,
            explanation="Temporal context and destination novelty catch mimicry attacks.",
        ),
        QuestionItem(
            question_id="Q-CS-DEC-1",
            domain="Cybersecurity",
            skill_tag="Mentoring Alignment",
            stage="decision",
            prompt="Your IDS prototype flags 15% of benign developer traffic. How do you proceed?",
            options=[
                "Ignore false positives and report only recall",
                "Analyze benign false-positive clusters and review threshold trade-offs with your guide",
                "Hardcode an allowlist for every IP",
                "Switch to random guessing",
            ],
            correct_index=1,
            explanation="Error clustering + precision-recall trade-off analysis is essential in security.",
        ),
        # Cloud Systems
        QuestionItem(
            question_id="Q-CL-BASE-1",
            domain="Cloud Systems",
            skill_tag="Distributed Computing",
            stage="baseline",
            prompt="Why can naive horizontal autoscaling worsen a cascading database failure?",
            options=[
                "New stateless pods open even more connections, amplifying DB lock contention",
                "Autoscaling deletes persistent volumes",
                "Kubernetes disables TCP keepalive",
                "Pods run slower when replicated",
            ],
            correct_index=0,
            explanation="Without connection pooling / circuit breakers, scaling workers overloads the DB.",
        ),
        QuestionItem(
            question_id="Q-CL-POST-1",
            domain="Cloud Systems",
            skill_tag="MLOps",
            stage="post_guidance",
            prompt="Which pattern prevents duplicate side effects when an async worker retries a timed-out job?",
            options=[
                "Idempotency keys with deduplicated state transitions",
                "Increasing HTTP timeout to 1 hour",
                "Disabling retries altogether",
                "Using UDP instead of TCP",
            ],
            correct_index=0,
            explanation="Idempotency keys ensure safe retries under at-least-once delivery.",
        ),
        QuestionItem(
            question_id="Q-CL-TRANS-1",
            domain="Cloud Systems",
            skill_tag="Distributed Computing",
            stage="transfer",
            prompt="During a traffic spike, p99 latency jumps 10x while p50 stays flat. What is the likely cause?",
            options=[
                "Head-of-line blocking / tail GC pauses or lock contention on shared resources",
                "CPU clock speed doubled",
                "DNS TTL is too short",
                "JSON keys are sorted",
            ],
            correct_index=0,
            explanation="Tail latency spikes while median stays flat point to queueing/contention.",
        ),
        QuestionItem(
            question_id="Q-CL-DEC-1",
            domain="Cloud Systems",
            skill_tag="Mentoring Alignment",
            stage="decision",
            prompt="Load testing reveals your microservice fails at 2x target RPS. What do you bring to your faculty meeting?",
            options=[
                "Only the passing 1x RPS screenshot",
                "Flamegraph/p99 bottleneck trace and proposed backpressure mitigation",
                "A request to lower the target RPS without testing",
                "Nothing until final submission",
            ],
            correct_index=1,
            explanation="Profiling evidence + mitigation options drive productive systems mentoring.",
        ),
    ]


def _seed_evidences() -> List[FacultyAssessmentEvidence]:
    now = datetime.now(timezone.utc).isoformat()
    return [
        # ST101: Canonical PRD example! Prof A (Independent) -> 45% evidence; Prof B (Structured) -> +50 pts, 95% evidence!
        FacultyAssessmentEvidence(
            student_id="ST101",
            faculty_id="FAC-A",
            baseline_score=40.0,
            post_guidance_score=45.0,
            learning_improvement=5.0,
            mentorship_response_score=42.0,
            feedback_transfer_score=48.0,
            decision_compatibility_score=45.0,
            identified_gaps=["Statistical Validation", "Overfitting Prevention"],
            verified_skills=["Python"],
            timestamp=now,
        ),
        FacultyAssessmentEvidence(
            student_id="ST101",
            faculty_id="FAC-B",
            baseline_score=40.0,
            post_guidance_score=90.0,
            learning_improvement=50.0,
            mentorship_response_score=96.0,
            feedback_transfer_score=85.0,
            decision_compatibility_score=94.0,
            identified_gaps=["Statistical Validation", "Overfitting Prevention"],
            verified_skills=["Python", "Model Evaluation"],
            timestamp=now,
        ),
        FacultyAssessmentEvidence(
            student_id="ST101",
            faculty_id="FAC-C",
            baseline_score=40.0,
            post_guidance_score=75.0,
            learning_improvement=35.0,
            mentorship_response_score=74.0,
            feedback_transfer_score=70.0,
            decision_compatibility_score=75.0,
            identified_gaps=["Statistical Validation"],
            verified_skills=["Python", "Model Evaluation"],
            timestamp=now,
        ),
        # ST102: Thrives with Prof A (Independent)
        FacultyAssessmentEvidence(
            student_id="ST102",
            faculty_id="FAC-A",
            baseline_score=82.0,
            post_guidance_score=95.0,
            learning_improvement=13.0,
            mentorship_response_score=94.0,
            feedback_transfer_score=92.0,
            decision_compatibility_score=95.0,
            identified_gaps=["Model Calibration"],
            verified_skills=["Deep Learning", "PyTorch", "Computer Vision"],
            timestamp=now,
        ),
        # ST103: Claimed Deep Learning, actually weak baseline (35), huge growth under Prof B
        FacultyAssessmentEvidence(
            student_id="ST103",
            faculty_id="FAC-A",
            baseline_score=35.0,
            post_guidance_score=42.0,
            learning_improvement=7.0,
            mentorship_response_score=40.0,
            feedback_transfer_score=45.0,
            decision_compatibility_score=45.0,
            identified_gaps=["Statistical Validation", "Overfitting Prevention"],
            verified_skills=["Feature Engineering"],
            timestamp=now,
        ),
        FacultyAssessmentEvidence(
            student_id="ST103",
            faculty_id="FAC-B",
            baseline_score=35.0,
            post_guidance_score=88.0,
            learning_improvement=53.0,
            mentorship_response_score=92.0,
            feedback_transfer_score=84.0,
            decision_compatibility_score=90.0,
            identified_gaps=["Statistical Validation", "Overfitting Prevention"],
            verified_skills=["Feature Engineering", "Machine Learning"],
            timestamp=now,
        ),
        # ST104: Cybersecurity -> Prof C
        FacultyAssessmentEvidence(
            student_id="ST104",
            faculty_id="FAC-C",
            baseline_score=72.0,
            post_guidance_score=94.0,
            learning_improvement=22.0,
            mentorship_response_score=93.0,
            feedback_transfer_score=90.0,
            decision_compatibility_score=95.0,
            identified_gaps=["Cloud Systems"],
            verified_skills=["Threat Detection", "Anomaly Detection"],
            timestamp=now,
        ),
        # ST105: LLM research -> Prof A
        FacultyAssessmentEvidence(
            student_id="ST105",
            faculty_id="FAC-A",
            baseline_score=78.0,
            post_guidance_score=92.0,
            learning_improvement=14.0,
            mentorship_response_score=91.0,
            feedback_transfer_score=89.0,
            decision_compatibility_score=94.0,
            identified_gaps=["Statistical Validation"],
            verified_skills=["LLMs", "Deep Learning"],
            timestamp=now,
        ),
        # ST106: Data Science -> Prof B
        FacultyAssessmentEvidence(
            student_id="ST106",
            faculty_id="FAC-B",
            baseline_score=65.0,
            post_guidance_score=90.0,
            learning_improvement=25.0,
            mentorship_response_score=89.0,
            feedback_transfer_score=88.0,
            decision_compatibility_score=92.0,
            identified_gaps=["Overfitting Prevention"],
            verified_skills=["Statistical Validation", "Feature Engineering"],
            timestamp=now,
        ),
        # ST107: Cloud Systems -> Prof D
        FacultyAssessmentEvidence(
            student_id="ST107",
            faculty_id="FAC-D",
            baseline_score=60.0,
            post_guidance_score=88.0,
            learning_improvement=28.0,
            mentorship_response_score=88.0,
            feedback_transfer_score=85.0,
            decision_compatibility_score=90.0,
            identified_gaps=["MLOps"],
            verified_skills=["Kubernetes", "Distributed Computing"],
            timestamp=now,
        ),
        # ST108: Medical Imaging -> Prof A or B
        FacultyAssessmentEvidence(
            student_id="ST108",
            faculty_id="FAC-A",
            baseline_score=70.0,
            post_guidance_score=86.0,
            learning_improvement=16.0,
            mentorship_response_score=86.0,
            feedback_transfer_score=84.0,
            decision_compatibility_score=88.0,
            identified_gaps=["Overfitting Prevention", "Statistical Validation"],
            verified_skills=["Computer Vision", "Model Evaluation"],
            timestamp=now,
        ),
        # ST109: Cybersecurity -> Prof C
        FacultyAssessmentEvidence(
            student_id="ST109",
            faculty_id="FAC-C",
            baseline_score=68.0,
            post_guidance_score=89.0,
            learning_improvement=21.0,
            mentorship_response_score=88.0,
            feedback_transfer_score=86.0,
            decision_compatibility_score=90.0,
            identified_gaps=["Anomaly Detection"],
            verified_skills=["Threat Detection", "Applied AI"],
            timestamp=now,
        ),
        # ST110: Cloud Systems -> Prof D
        FacultyAssessmentEvidence(
            student_id="ST110",
            faculty_id="FAC-D",
            baseline_score=75.0,
            post_guidance_score=93.0,
            learning_improvement=18.0,
            mentorship_response_score=92.0,
            feedback_transfer_score=90.0,
            decision_compatibility_score=94.0,
            identified_gaps=["Cybersecurity"],
            verified_skills=["Distributed Computing", "Cloud Systems"],
            timestamp=now,
        ),
        # ST111: Fraud & Anomaly -> Prof C
        FacultyAssessmentEvidence(
            student_id="ST111",
            faculty_id="FAC-C",
            baseline_score=58.0,
            post_guidance_score=87.0,
            learning_improvement=29.0,
            mentorship_response_score=88.0,
            feedback_transfer_score=84.0,
            decision_compatibility_score=88.0,
            identified_gaps=["Statistical Validation"],
            verified_skills=["Anomaly Detection", "Feature Engineering"],
            timestamp=now,
        ),
        # Note: ST112 intentionally has NO evidence yet to demonstrate BR-08 missing evidence handling!
    ]


class GuideWiseStore:
    def __init__(self) -> None:
        self.students: List[Student] = []
        self.faculty: List[Faculty] = []
        self.question_bank: List[QuestionItem] = []
        self.evidences: List[FacultyAssessmentEvidence] = []
        self.weights: WeightConfig = WeightConfig()
        self.latest_matrix: List[PairwiseCompatibility] = []
        self.latest_allocation: Optional[AllocationRunResult] = None
        self.audit_logs: List[AuditLogEntry] = []
        self._load_or_seed()

    def _load_or_seed(self) -> None:
        DATA_DIR.mkdir(parents=True, exist_ok=True)
        if STATE_FILE.exists():
            try:
                raw = json.loads(STATE_FILE.read_text(encoding="utf-8"))
                self.students = [Student(**s) for s in raw.get("students", [])]
                self.faculty = [Faculty(**f) for f in raw.get("faculty", [])]
                self.question_bank = [QuestionItem(**q) for q in raw.get("question_bank", [])]
                self.evidences = [
                    FacultyAssessmentEvidence(**e) for e in raw.get("evidences", [])
                ]
                self.weights = WeightConfig(**raw.get("weights", {}))
                self.latest_matrix = [
                    PairwiseCompatibility(**m) for m in raw.get("latest_matrix", [])
                ]
                if raw.get("latest_allocation"):
                    self.latest_allocation = AllocationRunResult(**raw["latest_allocation"])
                self.audit_logs = [AuditLogEntry(**a) for a in raw.get("audit_logs", [])]
                if self.students and self.faculty:
                    return
            except Exception:
                pass
        self.reset_seed()

    def reset_seed(self) -> None:
        fac_csv = DATA_DIR / "faculty.csv"
        stu_csv = DATA_DIR / "students.csv"
        if fac_csv.exists() and stu_csv.exists():
            self._load_from_csvs(fac_csv, stu_csv)
            return
        self.students = _seed_students()
        self.faculty = _seed_faculty()
        self.question_bank = _seed_question_bank()
        self.evidences = _seed_evidences()
        self.weights = WeightConfig()
        self.latest_matrix = []
        self.latest_allocation = None
        self.audit_logs = [
            AuditLogEntry(
                log_id=str(uuid.uuid4())[:8],
                timestamp=datetime.now(timezone.utc).isoformat(),
                actor="SYSTEM",
                action="SEED_INITIALIZED",
                details="Initialized 12 students, 4 faculty, and multi-domain dynamic question bank.",
            )
        ]
        self.save()

    def _load_from_csvs(self, fac_csv: Path, stu_csv: Path) -> None:
        styles = [MentoringStyle.INDEPENDENT, MentoringStyle.STRUCTURED, MentoringStyle.EXAMPLE_BASED]
        faculty_list: List[Faculty] = []
        with fac_csv.open("r", encoding="utf-8") as fh:
            for idx, row in enumerate(csv.DictReader(fh)):
                fid = row["faculty_id"].strip()
                exp = [x.strip() for x in (row.get("expertise") or "").split("|") if x.strip()]
                avail_slots = int(row.get("available_slots") or row.get("max_students") or 0)
                style = styles[idx % len(styles)]
                guidance = {
                    dom: f"{style.value} Guidance ({dom}): Focus on core {dom} fundamentals, validation splits, and measurable error analysis."
                    for dom in (exp or ["General"])
                }
                faculty_list.append(
                    Faculty(
                        faculty_id=fid,
                        name=row["name"].strip(),
                        department=row.get("department", "CSE").strip(),
                        expertise_areas=exp,
                        eligible_domains=exp,
                        mentoring_style=style,
                        max_capacity=avail_slots,
                        available=avail_slots > 0,
                        availability_slot="Morning",
                        guidance_samples=guidance,
                    )
                )

        students_list: List[Student] = []
        evidences_list: List[FacultyAssessmentEvidence] = []
        rng = random.Random(42)
        now = datetime.now(timezone.utc).isoformat()
        with stu_csv.open("r", encoding="utf-8") as fh:
            for idx, row in enumerate(csv.DictReader(fh)):
                sid = row["student_id"].strip()
                interests = [x.strip() for x in (row.get("interests") or "").split("|") if x.strip()]
                skills = [x.strip() for x in (row.get("skills") or "").split("|") if x.strip()]
                raw_prefs = [row.get("pref1", "").strip(), row.get("pref2", "").strip(), row.get("pref3", "").strip()]
                prefs = list(dict.fromkeys([p for p in raw_prefs if p]))
                domain = interests[0] if interests else "Unspecified"
                interest_str = ", ".join(interests) if interests else (row.get("project_idea") or "").strip()

                # Seed realistic pre-trial evidence for S001..S054; leave S055..S060 as edge/cold-start cases
                has_ev = idx < 54 and bool(prefs) and bool(interests)
                verified = skills[:2] if has_ev else []
                gaps = [interests[-1]] if (has_ev and interests) else []

                students_list.append(
                    Student(
                        student_id=sid,
                        name=row["name"].strip(),
                        email=f"{sid.lower()}@university.edu",
                        cgpa=float(row.get("cgpa") or 7.5),
                        project_domain=domain,
                        project_interest=interest_str,
                        claimed_skills=skills,
                        project_description=(row.get("project_idea") or "").strip(),
                        ranked_preferences=prefs,
                        availability_slot="Morning",
                        assessment_completed=has_ev,
                        verified_skills=verified,
                        knowledge_gaps=gaps,
                        missing_evidence=not has_ev,
                    )
                )

                if has_ev:
                    for p_idx, fid in enumerate(prefs[:2]):
                        base = round(rng.uniform(45.0, 75.0), 1)
                        gain = round(rng.uniform(12.0, 38.0) if p_idx == 1 else rng.uniform(8.0, 28.0), 1)
                        post = min(98.0, round(base + gain, 1))
                        evidences_list.append(
                            FacultyAssessmentEvidence(
                                student_id=sid,
                                faculty_id=fid,
                                baseline_score=base,
                                post_guidance_score=post,
                                learning_improvement=round(post - base, 1),
                                mentorship_response_score=min(98.0, round(post * 0.95 + 4.0, 1)),
                                feedback_transfer_score=round(rng.uniform(72.0, 94.0), 1),
                                decision_compatibility_score=round(rng.uniform(75.0, 96.0), 1),
                                identified_gaps=gaps,
                                verified_skills=verified,
                                timestamp=now,
                            )
                        )

        self.faculty = faculty_list
        self.students = students_list
        self.question_bank = _seed_question_bank()
        self.evidences = evidences_list
        self.weights = WeightConfig()
        self.latest_matrix = []
        self.latest_allocation = None
        self.audit_logs = [
            AuditLogEntry(
                log_id=str(uuid.uuid4())[:8],
                timestamp=now,
                actor="SYSTEM",
                action="CSV_DATASET_LOADED",
                details=f"Loaded {len(students_list)} students and {len(faculty_list)} faculty from CSV dataset (57 total seats).",
            )
        ]
        self.save()

    def save(self) -> None:
        DATA_DIR.mkdir(parents=True, exist_ok=True)
        payload = {
            "students": [s.model_dump() for s in self.students],
            "faculty": [f.model_dump() for f in self.faculty],
            "question_bank": [q.model_dump() for q in self.question_bank],
            "evidences": [e.model_dump() for e in self.evidences],
            "weights": self.weights.model_dump(),
            "latest_matrix": [m.model_dump() for m in self.latest_matrix],
            "latest_allocation": self.latest_allocation.model_dump()
            if self.latest_allocation
            else None,
            "audit_logs": [a.model_dump() for a in self.audit_logs],
        }
        STATE_FILE.write_text(json.dumps(payload, indent=2), encoding="utf-8")

    def add_audit(self, actor: str, action: str, details: str) -> None:
        self.audit_logs.insert(
            0,
            AuditLogEntry(
                log_id=str(uuid.uuid4())[:8],
                timestamp=datetime.now(timezone.utc).isoformat(),
                actor=actor,
                action=action,
                details=details,
            ),
        )
        self.audit_logs = self.audit_logs[:100]
        self.save()


store = GuideWiseStore()
