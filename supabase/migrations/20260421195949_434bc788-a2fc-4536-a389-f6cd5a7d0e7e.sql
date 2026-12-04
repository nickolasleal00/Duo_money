-- 1. Create a new enum type for owner_type
CREATE TYPE public.owner_type_enum AS ENUM ('pessoa_a', 'pessoa_b', 'casal');

-- 2. Add owner_type column to transactions
ALTER TABLE public.transactions ADD COLUMN owner_type public.owner_type_enum;

-- 3. Migrate data from person to owner_type in transactions
UPDATE public.transactions 
SET owner_type = CASE 
    WHEN person::text = 'person_a' THEN 'pessoa_a'::public.owner_type_enum
    WHEN person::text = 'person_b' THEN 'pessoa_b'::public.owner_type_enum
    ELSE 'casal'::public.owner_type_enum
END;

-- 4. Set owner_type as NOT NULL and default
ALTER TABLE public.transactions ALTER COLUMN owner_type SET NOT NULL;
ALTER TABLE public.transactions ALTER COLUMN owner_type SET DEFAULT 'casal';

-- 5. Repeat for recurring_transactions if it exists
DO $$ 
BEGIN 
    IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'recurring_transactions') THEN
        ALTER TABLE public.recurring_transactions ADD COLUMN owner_type public.owner_type_enum;
        UPDATE public.recurring_transactions 
        SET owner_type = CASE 
            WHEN person::text = 'person_a' THEN 'pessoa_a'::public.owner_type_enum
            WHEN person::text = 'person_b' THEN 'pessoa_b'::public.owner_type_enum
            ELSE 'casal'::public.owner_type_enum
        END;
        ALTER TABLE public.recurring_transactions ALTER COLUMN owner_type SET NOT NULL;
        ALTER TABLE public.recurring_transactions ALTER COLUMN owner_type SET DEFAULT 'casal';
        ALTER TABLE public.recurring_transactions DROP COLUMN person;
    END IF;
END $$;

-- 6. Drop old column and old type
ALTER TABLE public.transactions DROP COLUMN person;
-- DROP TYPE public.person_type; -- Keep it if needed for other things, but let's see. 
-- Actually it's better to drop it if it's not used.
