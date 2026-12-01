ALTER TABLE classroom_assessments DROP CONSTRAINT classroom_assessments_topic_check;
ALTER TABLE classroom_assessments ADD CONSTRAINT classroom_assessments_topic_check
    CHECK (topic IN ('middleware', 'layers', 'errors', 'logs', 'git-github', 'cron', 'relational-diagram', 'ceiabd-hardware', 'ceiabd-colab'));
