
from deep_translator import GoogleTranslator

def translate_english_to_french():
    print("English to French Translator")
    print("----------------------------")

    english_text = input("Enter English text: ")

    try:
        french_text = GoogleTranslator(
            source="en",
            target="fr"
        ).translate(english_text)

        print("\nFrench translation:", french_text)

    except Exception as error:
        print("Translation failed:", error)


translate_english_to_french()
